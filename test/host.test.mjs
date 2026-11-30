/**
 * Host-half tests: the real route handler runs against a fake Cordis context and
 * a fake filesystem, so no Harness process is needed.
 */
import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'

import { apply } from '../index.js'

/** A platform-absolute working directory; no file is touched on disk. */
const CWD = path.resolve(`${path.sep}ws`)
const abs = (relative) => path.resolve(CWD, relative)

/**
 * Build one fake Host context, run `apply`, and return the captured route.
 * @param {object} [options] - fixture switches.
 * @param {boolean} [options.permanent] - whether the registry offers deleteSession.
 * @param {string[]} [options.existing] - files present on the fake disk.
 * @param {Set<string>} [options.denied] - files the fake filesystem refuses to delete.
 * @param {boolean} [options.archiveRefused] - whether archiving refuses with running work.
 */
function fixture(options = {}) {
  const state = {
    route: undefined,
    summaryCalls: [],
    archived: 0,
    deletedSessions: [],
    deletedFiles: [],
  }
  const existing = new Set((options.existing ?? [
    'out/report.docx',
    'src/app.ts',
    'src/created.ts',
    'notes/todo.md',
  ]).map(abs))
  const denied = options.denied ?? new Set()
  const summaries = {
    5: {
      turn: 1,
      cwd: CWD,
      total: 3,
      files: [{ path: 'out/report.docx' }, { path: 'src/app.ts' }, { path: 'gone/removed.txt' }],
    },
    12: { turn: 2, cwd: CWD, total: 1, files: [{ path: 'notes/todo.md' }] },
  }
  const events = [
    { type: 'session/start-seed', seq: 1, data: {} },
    { type: 'working-directory/change', seq: 2, data: { cwd: CWD } },
    { type: 'workspace/changes', seq: 5, data: { turn: 1 } },
    {
      type: 'tool/call',
      seq: 6,
      data: {
        turn: 1, step: 1, callId: 'call-write', name: 'write',
        arguments: JSON.stringify({ file_path: 'src/created.ts', content: 'x' }),
      },
    },
    {
      type: 'tool/call',
      seq: 7,
      data: {
        turn: 1, step: 1, callId: 'call-patch', name: 'apply_patch',
        arguments: JSON.stringify({
          input: [
            '*** Begin Patch',
            '*** Add File: src/created.ts',
            '+x',
            '*** Update File: src/app.ts',
            '+y',
            '*** Move to: src/moved.ts',
            '*** End Patch',
          ].join('\n'),
        }),
      },
    },
    {
      type: 'tool/call',
      seq: 8,
      data: {
        turn: 1, step: 2, callId: 'call-read', name: 'read',
        arguments: JSON.stringify({ file_path: 'src/unrelated.ts' }),
      },
    },
    { type: 'deliverables/presented', seq: 9, data: { turn: 1, callId: 'call-present', files: [{ path: 'out/report.docx' }] } },
    { type: 'workspace/changes', seq: 12, data: { turn: 2 } },
  ]
  const registry = {
    archiveSession: async () => {
      if (options.archiveRefused === true) {
        const error = new Error('running work')
        error.name = 'WorkspaceActiveSessionError'
        error.activity = [{ kind: 'turn' }, { kind: 'job', items: [{ id: 'job-1', label: 'build' }] }]
        throw error
      }
      state.archived += 1
    },
  }
  if (options.permanent !== false) {
    registry.deleteSession = async (sessionId) => {
      state.deletedSessions.push(sessionId)
      return { deleted: true }
    }
  }
  const ctx = {
    effect: (callback) => callback(),
    get: (name) => (name === 'workspaceChanges'
      ? {
        summary: (sessionId, seq) => {
          state.summaryCalls.push(seq)
          return summaries[seq]
        },
      }
      : undefined),
    connection: {
      fetch: {
        register: (route) => {
          state.route = route
          return async () => {}
        },
      },
    },
    sessionQuery: {
      readSession: async (sessionId) => {
        if (sessionId !== 'session-1') throw new Error(`unknown session ${sessionId}`)
        return { session: { cwd: CWD }, events }
      },
    },
    workspaceRegistry: registry,
    fs: {
      resolve: async (target) => ({ displayPath: target }),
      stat: async (target) => (existing.has(target.displayPath) ? { type: 'file', size: 2048 } : undefined),
      deleteFile: async (target) => {
        if (denied.has(target.displayPath)) {
          const error = new Error('denied')
          error.code = 'FS_SANDBOX_DENIED'
          throw error
        }
        existing.delete(target.displayPath)
        state.deletedFiles.push(target.displayPath)
      },
    },
  }
  apply(ctx)
  const call = async (body) => {
    const request = new Request('http://host/api/session-files', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    const response = await state.route.fetch(request)
    return { status: response.status, body: await response.json() }
  }
  return { state, call }
}

test('registers one authenticated POST route', () => {
  const { state } = fixture()
  assert.equal(state.route?.path, '/api/session-files')
  assert.deepEqual(state.route?.methods, ['POST'])
  assert.equal(state.route?.requestBody, 'buffered')
})

test('lists changed, written, delivered, and moved files that still exist', async () => {
  const { state, call } = fixture({ existing: ['out/report.docx', 'src/app.ts', 'src/created.ts', 'src/moved.ts', 'notes/todo.md'] })
  const { body } = await call({ action: 'list', sessionId: 'session-1' })
  assert.equal(body.ok, true)
  assert.equal(body.value.cwd, CWD)
  assert.equal(body.value.permanent, true)
  assert.deepEqual(body.value.files.map(file => file.display), [
    'notes/todo.md',
    'out/report.docx',
    'src/app.ts',
    'src/created.ts',
    'src/moved.ts',
  ])
  assert.equal(body.value.files[0].size, 2048)
  assert.equal(body.value.files[0].path, abs('notes/todo.md'))
  // The read-only tool call is never a candidate.
  assert.equal(body.value.files.some(file => file.display.includes('unrelated')), false)
  // Every workspace/changes event asks for its own summary.
  assert.deepEqual(state.summaryCalls, [5, 12])
  // Candidates include the file the Host no longer serves, so the count differs from the list.
  assert.equal(body.value.truncated, false)
})

test('drops a listed path that no longer exists on disk', async () => {
  const { call } = fixture({ existing: ['src/app.ts'] })
  const { body } = await call({ action: 'list', sessionId: 'session-1' })
  assert.deepEqual(body.value.files.map(file => file.display), ['src/app.ts'])
})

test('reports no permanent delete when the registry does not provide one', async () => {
  const { call } = fixture({ permanent: false })
  const { body } = await call({ action: 'list', sessionId: 'session-1' })
  assert.equal(body.value.permanent, false)
})

test('permanently deletes the conversation after the selected files', async () => {
  const { state, call } = fixture()
  const { body } = await call({
    action: 'delete',
    sessionId: 'session-1',
    paths: [abs('out/report.docx'), abs('src/created.ts')],
  })
  assert.equal(body.ok, true)
  assert.deepEqual(body.value, {
    permanent: true,
    removed: true,
    active: [],
    deleted: [abs('out/report.docx'), abs('src/created.ts')],
    failed: [],
  })
  assert.deepEqual(state.deletedSessions, ['session-1'])
  assert.equal(state.archived, 0)
})

test('removes the conversation even when no file is selected', async () => {
  const { state, call } = fixture()
  const { body } = await call({ action: 'delete', sessionId: 'session-1', paths: [] })
  assert.deepEqual(body.value.deleted, [])
  assert.deepEqual(body.value.failed, [])
  assert.deepEqual(state.deletedSessions, ['session-1'])
})

test('refuses a path the conversation never produced', async () => {
  const { state, call } = fixture({ existing: ['src/app.ts'] })
  const { body } = await call({ action: 'delete', sessionId: 'session-1', paths: [abs('etc/passwd')] })
  assert.deepEqual(body.value.deleted, [])
  assert.deepEqual(body.value.failed, [{ path: abs('etc/passwd'), code: 'session-files/unknown-file' }])
  assert.deepEqual(state.deletedFiles, [])
})

test('reports a sandbox-denied file and still removes the conversation', async () => {
  const { state, call } = fixture({ existing: ['src/app.ts'], denied: new Set([abs('src/app.ts')]) })
  const { body } = await call({ action: 'delete', sessionId: 'session-1', paths: [abs('src/app.ts')] })
  assert.deepEqual(body.value.deleted, [])
  assert.deepEqual(body.value.failed, [{ path: abs('src/app.ts'), code: 'FS_SANDBOX_DENIED' }])
  assert.equal(body.value.removed, true)
  assert.deepEqual(state.deletedSessions, ['session-1'])
})

test('archives first when the Host cannot permanently delete', async () => {
  const { state, call } = fixture({ permanent: false })
  const { body } = await call({ action: 'delete', sessionId: 'session-1', paths: [abs('src/app.ts')] })
  assert.equal(body.value.permanent, false)
  assert.equal(body.value.removed, true)
  assert.deepEqual(body.value.deleted, [abs('src/app.ts')])
  assert.equal(state.archived, 1)
})

test('touches no file when archiving is refused for running work', async () => {
  const { state, call } = fixture({ permanent: false, archiveRefused: true })
  const { body } = await call({ action: 'delete', sessionId: 'session-1', paths: [abs('src/app.ts')] })
  assert.equal(body.value.removed, false)
  assert.deepEqual(body.value.active, [
    { kind: 'turn', labels: [] },
    { kind: 'job', labels: ['build'] },
  ])
  assert.deepEqual(body.value.deleted, [])
  assert.deepEqual(state.deletedFiles, [])
})

test('rejects an unknown action and an unknown conversation', async () => {
  const { call } = fixture()
  const badAction = await call({ action: 'explode', sessionId: 'session-1' })
  assert.equal(badAction.status, 400)
  assert.equal(badAction.body.ok, false)
  assert.equal(badAction.body.error.code, 'session-files/bad-request')

  const missing = await call({ action: 'list' })
  assert.equal(missing.status, 400)

  const unknown = await call({ action: 'list', sessionId: 'nope' })
  assert.equal(unknown.body.ok, false)
  assert.match(unknown.body.error.message, /unknown session/)
})

test('answers a non-JSON body with 400', async () => {
  const { state } = fixture()
  const request = new Request('http://host/api/session-files', { method: 'POST', body: 'not json' })
  const response = await state.route.fetch(request)
  assert.equal(response.status, 400)
  const body = await response.json()
  assert.equal(body.ok, false)
})