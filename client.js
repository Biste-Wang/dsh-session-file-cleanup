/**
 * Client half of session-files-cleanup: a Session menu row that lists the files a
 * conversation produced, lets the user pick which to delete, and archives the
 * conversation through the Host after the choice is confirmed.
 */
window.__ModuleLoader__.load({
  id: '@biste-wang/dsh-session-file-cleanup',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState, useSyncExternalStore } = React

    const NS = 'session-files'
    const ROUTE = 'api/session-files'
    const ICON_KEY = 'session-files.delete'

    const zh = {
      'menu.delete': '删除对话…',
      'dialog.title': '删除对话并清理文件',
      'dialog.desc.permanent': '「{title}」会被永久删除：对话日志、缓存与附件都会清除，无法恢复。勾选要一并删除的文件，未勾选的文件会保留。',
      'dialog.desc.archive': '「{title}」会被归档，可在侧栏的「已归档」中恢复；对话记录本身不会被删除。勾选要随对话一并删除的文件。',
      'dialog.loading': '正在查找这个对话创建或修改的文件…',
      'dialog.empty': '这个对话没有留下可删除的文件。',
      'dialog.count': '已选 {selected} / {total} 个文件',
      'dialog.selectAll': '全选',
      'dialog.clearAll': '取消全选',
      'dialog.truncated': '文件较多，这里只列出前 {total} 个。',
      'dialog.active': '这个对话仍有正在运行的工作：{names}。请先停止它，再回来删除。',
      'dialog.failedTitle': '以下文件没有删除：',
      'action.cancel': '取消',
      'action.delete': '删除对话',
      'action.deletePermanent': '永久删除',
      'action.deleting': '正在删除…',
      'action.close': '关闭',
      'error.load': '无法读取这个对话的文件：{message}',
      'error.delete': '删除失败：{message}',
      'error.remove': '文件已处理，但对话删除失败：{message}',
      'error.generic': '请求失败',
      'error.unknown': '未知错误',
      'file.permission': '没有权限',
      'file.sandbox': '超出沙盒允许的范围',
      'file.missing': '文件已不存在',
      'file.notFile': '不是普通文件',
      'file.unknown': '不在本对话的文件列表中',
      'toast.done': '对话已归档，同时删除了 {count} 个文件',
      'toast.archivedOnly': '对话已归档（没有删除文件）',
      'toast.deleted': '对话已永久删除，并删除了 {count} 个文件',
      'toast.deletedOnly': '对话已永久删除（没有删除文件）',
      'section.all': '全部文件',
    }

    const en = {
      'menu.delete': 'Delete conversation…',
      'dialog.title': 'Delete conversation and clean up files',
      'dialog.desc.permanent': '“{title}” will be permanently deleted — its log, caches, and attachments are erased and cannot be restored. Choose the files to delete with it; unchecked files are kept.',
      'dialog.desc.archive': '“{title}” will be archived and can be restored from the Archived filter in the sidebar; the conversation record itself is not deleted. Choose the files to delete along with it.',
      'dialog.loading': 'Looking for files this conversation created or changed…',
      'dialog.empty': 'This conversation left no files to delete.',
      'dialog.count': '{selected} of {total} files selected',
      'dialog.selectAll': 'Select all',
      'dialog.clearAll': 'Clear all',
      'dialog.truncated': 'Only the first {total} files are listed.',
      'dialog.active': 'This conversation still has running work: {names}. Stop it first, then delete.',
      'dialog.failedTitle': 'These files were not deleted:',
      'action.cancel': 'Cancel',
      'action.delete': 'Delete conversation',
      'action.deletePermanent': 'Delete permanently',
      'action.deleting': 'Deleting…',
      'action.close': 'Close',
      'error.load': 'Could not read this conversation’s files: {message}',
      'error.delete': 'Deletion failed: {message}',
      'error.remove': 'The files were handled, but deleting the conversation failed: {message}',
      'error.generic': 'The request failed',
      'error.unknown': 'Unknown error',
      'file.permission': 'Permission denied',
      'file.sandbox': 'Outside the sandbox boundary',
      'file.missing': 'The file is gone',
      'file.notFile': 'Not a regular file',
      'file.unknown': 'Not in this conversation’s file list',
      'toast.done': 'Conversation archived and {count} files deleted',
      'toast.archivedOnly': 'Conversation archived with no files deleted',
      'toast.deleted': 'Conversation permanently deleted and {count} files deleted',
      'toast.deletedOnly': 'Conversation permanently deleted with no files deleted',
      'section.all': 'All files',
    }

    const CSS = `
.sfc-backdrop{position:fixed;inset:0;z-index:1200;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.34);pointer-events:auto;}
.sfc-dialog{display:flex;flex-direction:column;width:min(580px,100%);max-height:min(82vh,760px);box-sizing:border-box;border-radius:var(--dsw-radius-lg,12px);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 20px 52px rgba(0,0,0,.26);outline:none;}
.sfc-head{padding:18px 20px 0;}
.sfc-title{margin:0;font-size:15px;font-weight:600;line-height:22px;}
.sfc-desc{margin:6px 0 0;font-size:12.5px;line-height:19px;color:var(--dsw-alias-label-secondary);}
.sfc-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px 6px;}
.sfc-count{font-size:12px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;}
.sfc-link{border:none;background:transparent;padding:2px 6px;border-radius:var(--dsw-radius-sm,6px);color:var(--dsw-alias-brand-primary);font-size:12px;cursor:pointer;}
.sfc-link:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));}
.sfc-link:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}
.sfc-list{margin:0;padding:0 20px 4px;list-style:none;overflow:auto;flex:1;min-height:56px;}
.sfc-row{display:flex;align-items:center;gap:10px;padding:6px 8px;margin:0 -8px;border-radius:var(--dsw-radius-sm,6px);cursor:pointer;}
.sfc-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1));}
.sfc-check{flex:none;width:14px;height:14px;margin:0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer;}
.sfc-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;}
.sfc-name{font-size:13px;line-height:18px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.sfc-path{font-size:11px;line-height:15px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.sfc-meta{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;}
.sfc-empty{padding:24px 0;font-size:12.5px;line-height:19px;color:var(--dsw-alias-label-secondary);}
.sfc-notice{margin:10px 20px 0;padding:8px 10px;border-radius:var(--dsw-radius-sm,6px);font-size:12px;line-height:18px;}
.sfc-notice--error{color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,transparent);}
.sfc-notice--warn{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#c08a2a) 12%,transparent);}
.sfc-failed{margin:4px 0 0;padding-left:16px;}
.sfc-failed li{font-size:11.5px;line-height:17px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;}
.sfc-foot{display:flex;justify-content:flex-end;gap:8px;padding:14px 20px 18px;}
.sfc-button{height:32px;padding:0 14px;border-radius:var(--dsw-radius-sm,6px);border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);font-size:13px;cursor:pointer;}
.sfc-button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1));}
.sfc-button:disabled{opacity:.55;cursor:default;}
.sfc-button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;}
.sfc-button--danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent);}
.sfc-button--danger:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);}
`

    /** Idle row action for one conversation. */
    function store(initial) {
      let value = initial
      const listeners = new Set()
      return {
        get: () => value,
        set: (next) => {
          value = next
          for (const listener of listeners) listener()
        },
        subscribe: (listener) => {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
      }
    }

    function basename(value) {
      const at = Math.max(value.lastIndexOf('/'), value.lastIndexOf('\\'))
      return at === -1 ? value : value.slice(at + 1)
    }

    function formatSize(bytes) {
      if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return ''
      if (bytes < 1024) return `${String(bytes)} B`
      const units = ['KB', 'MB', 'GB']
      let size = bytes / 1024
      let unit = 0
      while (size >= 1024 && unit < units.length - 1) {
        size /= 1024
        unit += 1
      }
      return `${size >= 10 ? size.toFixed(0) : size.toFixed(1)} ${units[unit]}`
    }

    /** Trash glyph used by the Session menu row. */
    function TrashIcon() {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 36 36', 'aria-hidden': true, focusable: false,
        style: { display: 'block' },
      },
      h('path', {
        d: 'M11 5.5h9.2L26 11.3V29a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2Z',
        fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinejoin: 'round',
      }),
      h('path', {
        d: 'M20 5.8V11a.6.6 0 0 0 .6.6H26',
        fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinejoin: 'round',
      }),
      h('path', {
        d: 'M14.5 20.8h8', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round',
      }))
    }

    return {
      inject: ['contextMenus', 'locale', 'slots', 'connection'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'session-files-cleanup: dictionaries')
        const t = ctx.locale.bind(NS)
        const pending = store(null)

        const messageOf = (reason) => (reason instanceof Error && reason.message.length > 0
          ? reason.message
          : t('error.unknown'))

        async function call(payload) {
          const response = await fetch(ROUTE, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload),
          })
          if (!response.ok) throw new Error(`HTTP ${String(response.status)}`)
          const body = await response.json()
          if (body === null || typeof body !== 'object' || body.ok !== true) {
            const message = body !== null && typeof body === 'object' && body.error !== null && typeof body.error === 'object'
              ? String(body.error.message ?? '') : ''
            throw new Error(message.length > 0 ? message : t('error.generic'))
          }
          return body.value
        }

        function failureLabel(code) {
          switch (code) {
            case 'FS_PERMISSION_DENIED': return t('file.permission')
            case 'FS_SANDBOX_DENIED': return t('file.sandbox')
            case 'FS_NOT_FOUND': return t('file.missing')
            case 'FS_NOT_REGULAR_FILE': return t('file.notFile')
            case 'session-files/unknown-file': return t('file.unknown')
            default: return typeof code === 'string' && code.length > 0 ? code : t('error.unknown')
          }
        }

        function DialogHost() {
          const target = useSyncExternalStore(pending.subscribe, pending.get, pending.get)
          if (target === null) return null
          return h(DialogForm, { key: target.sessionId, target })
        }

        function DialogForm({ target }) {
          const [phase, setPhase] = useState('loading')
          const [files, setFiles] = useState([])
          const [truncated, setTruncated] = useState(false)
          const [selected, setSelected] = useState(() => new Set())
          const [error, setError] = useState(null)
          const [active, setActive] = useState(null)
          const [result, setResult] = useState(null)
          const [permanent, setPermanent] = useState(false)
          const dialogRef = useRef(null)

          const close = useCallback(() => {
            if (phase === 'busy') return
            pending.set(null)
          }, [phase])

          useEffect(() => {
            let cancelled = false
            void (async () => {
              try {
                const value = await call({ action: 'list', sessionId: target.sessionId })
                if (cancelled) return
                const listed = Array.isArray(value?.files) ? value.files : []
                setFiles(listed)
                setSelected(new Set(listed.map(file => file.path)))
                setTruncated(Boolean(value?.truncated))
                setPermanent(value?.permanent === true)
                setPhase('ready')
              } catch (reason) {
                if (cancelled) return
                setError(t('error.load', { message: messageOf(reason) }))
                setPhase('ready')
              }
            })()
            return () => { cancelled = true }
          }, [target.sessionId])

          useEffect(() => {
            dialogRef.current?.focus()
          }, [])

          useEffect(() => {
            const onKeyDown = (event) => {
              if (event.key !== 'Escape') return
              event.preventDefault()
              event.stopPropagation()
              close()
            }
            document.addEventListener('keydown', onKeyDown, true)
            return () => { document.removeEventListener('keydown', onKeyDown, true) }
          }, [close])

          const allSelected = files.length > 0 && selected.size === files.length
          const toggle = (path) => {
            setSelected((current) => {
              const next = new Set(current)
              if (next.has(path)) next.delete(path)
              else next.add(path)
              return next
            })
          }
          const toggleAll = () => {
            setSelected(allSelected ? new Set() : new Set(files.map(file => file.path)))
          }
          const confirm = useCallback(async () => {
            if (phase === 'busy') return
            setPhase('busy')
            setError(null)
            setActive(null)
            try {
              const value = await call({ action: 'delete', sessionId: target.sessionId, paths: [...selected] })
              const running = Array.isArray(value?.active) ? value.active : []
              if (running.length > 0) {
                setActive(running)
                setPhase('ready')
                return
              }
              const deleted = Array.isArray(value?.deleted) ? value.deleted : []
              const failed = Array.isArray(value?.failed) ? value.failed : []
              const removalError = typeof value?.removalError === 'string' && value.removalError.length > 0
                ? value.removalError
                : null
              if (removalError !== null) {
                setResult({ deleted: deleted.length, failed })
                setError(t('error.remove', { message: removalError }))
                setPhase('done')
                return
              }
              if (failed.length > 0) {
                setResult({ deleted: deleted.length, failed })
                setPhase('done')
                return
              }
              pending.set(null)
              const wasPermanent = value?.permanent === true
              ctx.contextMenus.notify(
                deleted.length === 0
                  ? (wasPermanent ? t('toast.deletedOnly') : t('toast.archivedOnly'))
                  : (wasPermanent
                    ? t('toast.deleted', { count: deleted.length })
                    : t('toast.done', { count: deleted.length })),
                true,
              )
            } catch (reason) {
              setError(t('error.delete', { message: messageOf(reason) }))
              setPhase('ready')
            }
          }, [phase, selected, target.sessionId])

          const busy = phase === 'busy'
          const done = phase === 'done'
          const runningNames = active === null ? '' : active
            .flatMap(entry => (Array.isArray(entry.labels) && entry.labels.length > 0 ? entry.labels : [String(entry.kind)]))
            .join('、')

          const listRows = phase === 'loading'
            ? h('li', { className: 'sfc-empty' }, t('dialog.loading'))
            : files.length === 0
              ? h('li', { className: 'sfc-empty' }, t('dialog.empty'))
              : files.map(file => h('li', { key: file.path },
                h('label', { className: 'sfc-row' },
                  h('input', {
                    type: 'checkbox',
                    className: 'sfc-check',
                    checked: selected.has(file.path),
                    disabled: busy || done,
                    onChange: () => { toggle(file.path) },
                  }),
                  h('span', { className: 'sfc-text' },
                    h('span', { className: 'sfc-name' }, basename(file.path)),
                    h('span', { className: 'sfc-path' }, file.display)),
                  h('span', { className: 'sfc-meta' }, formatSize(file.size)))))

          const notices = h(React.Fragment, null,
            truncated ? h('div', { className: 'sfc-notice sfc-notice--warn', role: 'status' },
              t('dialog.truncated', { total: files.length })) : null,
            active === null ? null : h('div', { className: 'sfc-notice sfc-notice--warn', role: 'alert' },
              t('dialog.active', { names: runningNames })),
            error === null ? null : h('div', { className: 'sfc-notice sfc-notice--error', role: 'alert' }, error),
            result === null || result.failed.length === 0 ? null : h('div', { className: 'sfc-notice sfc-notice--warn' },
              h('strong', null, t('dialog.failedTitle')),
              h('ul', { className: 'sfc-failed' },
                result.failed.slice(0, 8).map((entry, index) => h('li', { key: `${entry.path}-${String(index)}` },
                  `${entry.path} — ${failureLabel(entry.code)}`)))))

          const footer = result !== null
            ? h('div', { className: 'sfc-foot' },
              h('button', { type: 'button', className: 'sfc-button', onClick: () => { pending.set(null) } },
                t('action.close')))
            : h('div', { className: 'sfc-foot' },
              h('button', { type: 'button', className: 'sfc-button', disabled: busy, onClick: close },
                t('action.cancel')),
              h('button', {
                type: 'button',
                className: 'sfc-button sfc-button--danger',
                disabled: busy || phase === 'loading',
                onClick: confirm,
              }, busy ? t('action.deleting') : (permanent ? t('action.deletePermanent') : t('action.delete'))))

          const dialog = h('div', {
            className: 'sfc-dialog',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': 'sfc-title',
            tabIndex: -1,
            ref: dialogRef,
          },
          h('div', { className: 'sfc-head' },
            h('h2', { className: 'sfc-title', id: 'sfc-title' }, t('dialog.title')),
            h('p', { className: 'sfc-desc' }, t(permanent ? 'dialog.desc.permanent' : 'dialog.desc.archive', { title: target.displayTitle }))),
          h('div', { className: 'sfc-toolbar' },
            h('span', { className: 'sfc-count' }, t('dialog.count', { selected: selected.size, total: files.length })),
            h('button', {
              type: 'button', className: 'sfc-link', disabled: busy || done || files.length === 0, onClick: toggleAll,
            }, allSelected ? t('dialog.clearAll') : t('dialog.selectAll'))),
          h('ul', { className: 'sfc-list', 'aria-label': t('section.all') }, listRows),
          notices,
          footer)

          return h('div', {
            className: 'sfc-backdrop',
            onMouseDown: (event) => { if (event.target === event.currentTarget) close() },
          }, h('style', null, CSS), dialog)
        }

        ctx.slots.inject('shell.overlay', () => ctx.slots.register(
          { name: 'shell.overlay', id: 'session-files.dialog', locale: NS },
          DialogHost,
        ))

        ctx.slots.inject('contextMenu.icon', () => ctx.slots.register(
          { name: 'contextMenu.icon', key: ICON_KEY },
          TrashIcon,
        ))

        ctx.effect(() => ctx.contextMenus.register({
          id: 'session.files',
          target: 'session',
          order: 590,
          resolve: (target) => [{
            id: 'delete-with-files',
            label: t('menu.delete'),
            icon: { key: ICON_KEY },
            danger: true,
            separatorBefore: true,
            run: () => {
              pending.set({ sessionId: target.sessionId, displayTitle: target.displayTitle })
            },
          }],
        }), 'session-files-cleanup: session menu row')
      },
    }
  },
})