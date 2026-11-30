/**
 * Host half of session-files-cleanup: one authenticated Fetch route that lists the
 * files a conversation wrote or changed, archives the conversation, and deletes the
 * files the user picked.
 */
import path from 'node:path'

/** Stable Cordis plugin name. */
export const name = 'session-files-cleanup'

/** Services this Host half cannot work without. */
export const inject = ['connection', 'sessionQuery', 'workspaceRegistry', 'fs']

/** Exact Fetch route below `/api`; the browser calls the document-relative `api/session-files`. */
const ROUTE = '/api/session-files'

/** Upper bound on listed and deleted files for one conversation. */
const MAX_FILES = 400

/** Tools whose arguments name a file the conversation wrote. */
const WRITE_TOOLS = new Set(['write', 'edit'])

const PATCH_FILE_LINE = /^\*\*\* (?:Add|Update|Delete) File: (.+)$/
const PATCH_MOVE_LINE = /^\*\*\* Move to: (.+)$/

/**
 * Resolve one declared path against the conversation's working directory.
 * @param {string} declared - path from the session log.
 * @param {string | undefined} cwd - working directory in effect at that point.
 * @returns {string | undefined} absolute path, or undefined when unresolvable.
 */
function resolveDeclared(declared, cwd) {
  if (typeof declared !== 'string') return undefined
  const trimmed = declared.trim()
  if (trimmed.length === 0) return undefined
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return undefined
  if (path.isAbsolute(trimmed)) return path.resolve(trimmed)
  if (cwd === undefined) return undefined
  return path.resolve(cwd, trimmed)
}

/**
 * Paths named by one file-writing tool call.
 * @param {unknown} data - `tool/call` event data.
 * @returns {string[]} declared paths in call order.
 */
function toolPaths(data) {
  if (data === null || typeof data !== 'object') return []
  const toolName = data.name
  if (typeof toolName !== 'string') return []
  let args
  try {
    args = typeof data.arguments === 'string' ? JSON.parse(data.arguments) : data.arguments
  } catch {
    return []
  }
  if (args === null || typeof args !== 'object') return []
  if (WRITE_TOOLS.has(toolName)) {
    return [args.file_path, args.path].filter(value => typeof value === 'string')
  }
  if (toolName === 'str_replace_editor') {
    return [args.path].filter(value => typeof value === 'string')
  }
  if (toolName === 'apply_patch') {
    const source = typeof args.input === 'string' ? args.input : typeof args.patch === 'string' ? args.patch : ''
    const found = []
    for (const line of source.split(/\r?\n/)) {
      const match = PATCH_FILE_LINE.exec(line) ?? PATCH_MOVE_LINE.exec(line)
      if (match !== null) found.push(match[1])
    }
    return found
  }
  return []
}

/**
 * Display form of one path: relative with slash separators inside the working
 * directory, absolute (slashes) elsewhere.
 * @param {string} absolute - absolute path.
 * @param {string | undefined} cwd - the conversation's working directory.
 * @returns {string} display path.
 */
function displayPath(absolute, cwd) {
  if (cwd !== undefined) {
    const relative = path.relative(cwd, absolute)
    if (relative.length > 0 && !relative.startsWith('..') && !path.isAbsolute(relative)) {
      return relative.split(path.sep).join('/')
    }
  }
  return absolute.split(path.sep).join('/')
}

/**
 * Human-readable activity labels for a running-work archive refusal.
 * @param {unknown} activity - error activity entries.
 * @returns {Array<{ kind: string, labels: string[] }>} normalized entries.
 */
function normalizeActivity(activity) {
  if (!Array.isArray(activity)) return []
  return activity.map((entry) => {
    const kind = entry !== null && typeof entry === 'object' && typeof entry.kind === 'string' ? entry.kind : 'other'
    const items = entry !== null && typeof entry === 'object' && Array.isArray(entry.items) ? entry.items : []
    const labels = items.map((item) => {
      if (item === null || typeof item !== 'object') return String(item)
      return typeof item.label === 'string' && item.label.length > 0 ? item.label : String(item.id ?? '')
    }).filter(label => label.length > 0)
    return { kind, labels }
  })
}

/**
 * Collect the files this conversation wrote or changed that still exist.
 * @param {object} ctx - plugin context.
 * @param {string} sessionId - conversation to inspect.
 * @param {AbortSignal | undefined} signal - caller cancellation.
 * @returns {Promise<object>} listing value.
 */
async function listFiles(ctx, sessionId, signal) {
  const snapshot = await ctx.sessionQuery.readSession(sessionId)
  const header = snapshot.session ?? {}
  let cwd = typeof header.cwd === 'string' && header.cwd.length > 0 ? header.cwd : undefined
  const changes = ctx.get('workspaceChanges')
  const candidates = new Set()
  const add = (declared) => {
    const absolute = resolveDeclared(declared, cwd)
    if (absolute !== undefined) candidates.add(absolute)
  }
  for (const event of snapshot.events ?? []) {
    if (event === null || typeof event !== 'object') continue
    if (event.type === 'working-directory/change') {
      const next = event.data !== null && typeof event.data === 'object' ? event.data.cwd : undefined
      if (typeof next === 'string' && next.length > 0) cwd = next
      continue
    }
    if (event.type === 'workspace/changes' && changes !== undefined) {
      let summary
      try {
        summary = changes.summary(sessionId, event.seq)
      } catch {
        summary = undefined
      }
      if (summary === undefined) continue
      const base = typeof summary.cwd === 'string' && summary.cwd.length > 0 ? summary.cwd : cwd
      for (const file of summary.files ?? []) add(resolveDeclared(file !== null && typeof file === 'object' ? file.path : undefined, base))
      continue
    }
    if (event.type === 'deliverables/presented') {
      const files = event.data !== null && typeof event.data === 'object' ? event.data.files : undefined
      for (const file of Array.isArray(files) ? files : []) add(file !== null && typeof file === 'object' ? file.path : undefined)
      continue
    }
    if (event.type === 'tool/call') {
      for (const declared of toolPaths(event.data)) add(declared)
    }
  }
  const files = []
  let truncated = false
  for (const absolute of candidates) {
    if (files.length >= MAX_FILES) {
      truncated = true
      break
    }
    let info
    try {
      const target = await ctx.fs.resolve(absolute, cwd === undefined ? undefined : { cwd }, signal)
      info = await ctx.fs.stat(target, signal)
    } catch {
      continue
    }
    if (info === undefined || info.type !== 'file') continue
    files.push({
      path: absolute,
      display: displayPath(absolute, cwd),
      size: typeof info.size === 'number' ? info.size : null,
    })
  }
  files.sort((left, right) => (left.display < right.display ? -1 : left.display > right.display ? 1 : 0))
  return {
    cwd: cwd ?? null,
    files,
    truncated,
    total: candidates.size,
    permanent: permanentDeleteOf(ctx) !== undefined,
  }
}

/**
 * The registry's permanent delete when a composed plugin provides it. The
 * Archive Manager copies its own `deleteSession` onto the live registry service
 * and exposes the same method over its Remote namespace; with no such plugin the
 * Host has no way to erase a conversation and callers archive instead.
 * @param {object} ctx - plugin context.
 * @returns {{ deleteSession: (sessionId: string) => Promise<unknown> } | undefined} provider.
 */
function permanentDeleteOf(ctx) {
  const registry = ctx.workspaceRegistry
  if (registry === undefined || registry === null) return undefined
  return typeof registry.deleteSession === 'function' ? registry : undefined
}

/**
 * File-effect policy for one conversation's deletions: the live session's own
 * approved policy when it is live, otherwise the conversation's working directory
 * as the writable root.
 * @param {object} ctx - plugin context.
 * @param {string} sessionId - conversation owning the files.
 * @param {string | undefined} cwd - the conversation's working directory.
 * @returns {object | undefined} sandbox execution policy.
 */
function policyFor(ctx, sessionId, cwd) {
  const live = ctx.get('sessions')?.get?.(sessionId)
  const sandbox = ctx.get('sandboxPolicy')
  if (live !== undefined && sandbox !== undefined && typeof sandbox.resolve === 'function') {
    try {
      return sandbox.resolve({ session: live })
    } catch {
      // Fall through to the explicit directory policy.
    }
  }
  if (cwd === undefined) return undefined
  return { mode: 'workspace-write', workspaceRoot: cwd }
}

/**
 * Remove the conversation and the selected files it produced.
 *
 * A registry that offers permanent delete (the Archive Manager's `deleteSession`)
 * erases the transcript, caches, and attachments, so the files are removed first:
 * a failure leaves the conversation alive and the run can be repeated. Without
 * that capability the only supported removal is archival, which refuses while
 * work runs, so the archive is attempted first and a refusal touches no file.
 * @param {object} ctx - plugin context.
 * @param {string} sessionId - conversation to remove.
 * @param {readonly string[]} requested - absolute paths the user checked.
 * @param {AbortSignal | undefined} signal - caller cancellation.
 * @returns {Promise<object>} deletion value.
 */
async function deleteSelected(ctx, sessionId, requested, signal) {
  const listing = await listFiles(ctx, sessionId, signal)
  const known = new Set(listing.files.map(file => file.path))
  const cwd = listing.cwd ?? undefined
  const provider = permanentDeleteOf(ctx)
  const permanent = provider !== undefined
  if (!permanent) {
    try {
      await ctx.workspaceRegistry.archiveSession(sessionId)
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.name === 'WorkspaceActiveSessionError') {
        return { permanent, removed: false, active: normalizeActivity(error.activity), deleted: [], failed: [] }
      }
      throw error
    }
  }
  const policy = policyFor(ctx, sessionId, cwd)
  const deleted = []
  const failed = []
  for (const absolute of requested.slice(0, MAX_FILES)) {
    if (!known.has(absolute)) {
      failed.push({ path: absolute, code: 'session-files/unknown-file' })
      continue
    }
    try {
      const target = await ctx.fs.resolve(absolute, cwd === undefined ? undefined : { cwd }, signal)
      const info = await ctx.fs.stat(target, signal)
      if (info === undefined) {
        failed.push({ path: absolute, code: 'FS_NOT_FOUND' })
        continue
      }
      if (info.type !== 'file') {
        failed.push({ path: absolute, code: 'FS_NOT_REGULAR_FILE' })
        continue
      }
      await ctx.fs.deleteFile(target, undefined, signal, policy)
      deleted.push(absolute)
    } catch (error) {
      failed.push({
        path: absolute,
        code: error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : 'FS_IO_ERROR',
      })
    }
  }
  if (!permanent) return { permanent, removed: true, active: [], deleted, failed }
  try {
    await provider.deleteSession(sessionId)
  } catch (error) {
    return {
      permanent,
      removed: false,
      active: [],
      deleted,
      failed,
      removalError: error instanceof Error ? error.message : String(error),
    }
  }
  return { permanent, removed: true, active: [], deleted, failed }
}

/**
 * Answer one route request.
 * @param {object} ctx - plugin context.
 * @param {Request} request - authenticated request.
 * @returns {Promise<Response>} JSON answer.
 */
async function handle(ctx, request) {
  let body
  try {
    body = await request.json()
  } catch {
    return Response.json({ ok: false, error: { code: 'session-files/bad-request', message: 'body is not JSON' } }, { status: 400 })
  }
  const sessionId = typeof body?.sessionId === 'string' ? body.sessionId : undefined
  if (sessionId === undefined || sessionId.length === 0) {
    return Response.json({ ok: false, error: { code: 'session-files/bad-request', message: 'sessionId is required' } }, { status: 400 })
  }
  try {
    if (body.action === 'list') {
      return Response.json({ ok: true, value: await listFiles(ctx, sessionId, request.signal) })
    }
    if (body.action === 'delete') {
      const paths = (Array.isArray(body.paths) ? body.paths : []).filter(value => typeof value === 'string')
      return Response.json({ ok: true, value: await deleteSelected(ctx, sessionId, paths, request.signal) })
    }
    return Response.json({ ok: false, error: { code: 'session-files/bad-request', message: 'unknown action' } }, { status: 400 })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const code = error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : 'session-files/failed'
    return Response.json({ ok: false, error: { code, message } })
  }
}

/**
 * Register the conversation-file route for this plugin's lifetime.
 * @param {object} ctx - Host plugin context.
 */
export function apply(ctx) {
  const route = {
    path: ROUTE,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handle(ctx, request),
  }
  ctx.effect(() => ctx.connection.fetch.register(route), 'session-files-cleanup: conversation files route')
}