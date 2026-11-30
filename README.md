# dsh-session-file-cleanup

**Delete a conversation and the files it produced — in one dialog.**

[English](README.md) · [简体中文](README.zh-CN.md)

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) Web plugin.
It adds **Delete conversation…** to a conversation's `⋯` menu. The dialog lists every
file that conversation wrote or changed, one checkbox per file, with a
**Select all / Clear all** toggle, and removes the conversation plus only the files you
keep checked.

```
┌──────────────────────────────────────────────────────────────┐
│ Delete conversation and clean up files                       │
│ “Q3 report” will be permanently deleted — its log, caches,    │
│ and attachments are erased. Choose the files to delete.       │
│                                                              │
│ 3 of 5 files selected                          [Clear all]    │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ ☑ report.docx           out/q3/report.docx         24 KB │ │
│ │ ☑ sheet.xlsx            out/q3/sheet.xlsx          11 KB │ │
│ │ ☑ summary.md            notes/summary.md            3 KB │ │
│ │ ☐ chart.png             out/q3/chart.png          180 KB │ │
│ │ ☐ scratch.txt           tmp/scratch.txt              1 KB │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                    [Cancel]  [Delete permanently] │
└──────────────────────────────────────────────────────────────┘
```

## Features

- **One row, one dialog** — the conversation menu gains `Delete conversation…`; nothing
  else in the sidebar changes.
- **Every file the conversation touched** — file-tool writes, `apply_patch` adds, updates,
  deletes and moves, delivered (`present`) files, and the Host's per-turn changed-file
  records, all resolved against the working directory in effect at that point of the log.
- **Checkbox selection** — per-file checkboxes, a live `n of m` count, and a
  **Select all / Clear all** shortcut. Unchecked files are left alone.
- **Honest about what "delete" means** — see [below](#what-delete-means). With the
  [Archive Manager](https://github.com/MichengAI/dsh-archive-manager) plugin installed it
  uses that plugin's permanent session delete; without it, DSH can only archive, and the
  dialog says so before you confirm.
- **Per-file failure reporting** — a file blocked by the filesystem sandbox or held by
  another process stays listed with its reason instead of failing silently.
- **No build step, no dependencies** — plain ES modules, no bundler, no runtime install
  scripts. A GitHub install needs no `prepare` script and no `allowBuilds` permission.

## Requirements

| | |
|---|---|
| DSH | `>=0.2.2-rc.1 <0.3.0-0` (declared as `engines.dsh`) |
| Node | `>=20` |
| Surface | Web GUI (browser or DSH Desktop) |
| Optional | [`@michengai/dsh-archive-manager`](https://github.com/MichengAI/dsh-archive-manager) for permanent conversation deletion |

The plugin acts for the owner of the Host. A non-owner remote caller is refused by the
Host before any file is touched.

## Install

### One step from the Plugins page

1. In DSH open **Plugins → Add plugin**.
2. Paste the repository address `github:Biste-Wang/dsh-session-file-cleanup` (or
   `https://github.com/Biste-Wang/dsh-session-file-cleanup`) and confirm.

The dialog accepts a package name, a GitHub repository address, or a local directory path,
so the GitHub form above installs straight from this repository.

### One command from a shell

```sh
# Desktop app profile
dsh plugin --profile desktop add github:Biste-Wang/dsh-session-file-cleanup

# Local web profile
dsh plugin --profile web add github:Biste-Wang/dsh-session-file-cleanup
```

From a checkout instead:

```sh
dsh plugin --profile desktop add /absolute/path/to/dsh-session-file-cleanup
```

Pin a commit (`github:Biste-Wang/dsh-session-file-cleanup#<sha>`) when you want the exact
code you reviewed.

### From npm

After the package is published to npm (see [PUBLISHING.md](PUBLISHING.md)):

```sh
dsh plugin --profile desktop add @biste-wang/dsh-session-file-cleanup
```

npm requires lowercase names, so the package scope stays `@biste-wang/…` while the GitHub
owner is `Biste-Wang`.

### After installing

Restart DSH so the Host half loads, then hard-refresh the page (`Ctrl+Shift+R`). A
conversation's `⋯` menu in the sidebar now shows **Delete conversation…**.

To uninstall: **Plugins → Conversation file cleanup → Uninstall**, or
`dsh plugin --profile desktop remove @biste-wang/dsh-session-file-cleanup`.

## Usage

1. In the sidebar, open a conversation's `⋯` menu (or right-click the row).
2. Choose **Delete conversation…**.
3. The dialog lists the files this conversation created or changed and still exists on
   disk. Every file starts checked; use the checkboxes or **Select all / Clear all**.
4. Confirm. The conversation is removed and the checked files are deleted. Files that could
   not be deleted remain listed with the reason.

## What "delete" means

Stock DSH cannot erase a conversation: sessions can be archived, never deleted, and their
logs stay on disk.

- **With [Archive Manager](https://github.com/MichengAI/dsh-archive-manager)** — this plugin
  uses the `deleteSession` capability that plugin adds to `ctx.workspaceRegistry`. The
  conversation's transcript, caches, and attachments are erased permanently, and the dialog
  says **Delete permanently**.
- **Without it** — the only supported removal is archival. The conversation leaves the
  sidebar list and stays restorable from the **Archived** filter; only the checked files are
  erased for good. The dialog says so before you confirm.

Ordering follows one rule — never strand files without their conversation, and never erase a
conversation after a refused removal:

| Path | Order | Why |
|---|---|---|
| Permanent delete | files → conversation | If the conversation removal fails, it is reported and the run can be repeated; no orphaned files. |
| Archive fallback | conversation → files | Archiving refuses while work runs; a refusal happens before any file is touched. |

Neither file deletion nor permanent conversation deletion can be undone.

## Which files are listed

The list is derived from the conversation's own Session log — never by scanning the
directory.

| Source | Covers |
|---|---|
| `workspace/changes` records | Every file the turn changed, including shell-created files (while the record lives in the running Host) |
| `write`, `edit`, `str_replace_editor` tool calls | Explicit file-tool targets |
| `apply_patch` input | `*** Add/Update/Delete File:` and `*** Move to:` targets |
| `deliverables/presented` events | Files the conversation delivered |

Then:

- relative paths resolve against the working directory in effect at that point of the log
  (`working-directory/change` events are honored);
- duplicates collapse to one row;
- only regular files that still exist are listed;
- at most 400 files per conversation;
- the list is sorted by display path (workspace-relative inside the working directory,
  absolute elsewhere).

## Safety

- The Host deletes a path only when it is also in the freshly recomputed candidate list for
  that conversation, so a stale or forged request cannot remove unrelated files.
- Deletions go through `ctx.fs` with the conversation's own file-effect policy, so the
  sandbox still applies: a file outside the writable boundary is reported
  (`FS_SANDBOX_DENIED` / `FS_PERMISSION_DENIED`) and kept.
- Directories, symlink targets that are not regular files, and paths the backend cannot
  resolve are never deleted.
- The route is an authenticated `POST /api/session-files` on the existing Connection channel;
  only the Host owner's browser Peer reaches it.

## Limitations

- **The built-in Archive action and Archive Manager's own delete keep working unchanged.**
  This plugin adds its own row; those two do not open this dialog.
- A file a conversation only produced through a shell command is listed while that turn's
  change record lives in the running Host. After a Host restart, only paths the log itself
  names (file tools, `apply_patch`, delivered files) are known. A workspace that is not a git
  repository never records shell changes.
- Files above the recorder's size limit or deleted since the turn are not listed.
- Works on the Web GUI only; there is no CLI/SDK surface and no agent tool. Deleting files is
  a user decision, so the model cannot invoke it.

## Configuration

None. The row and the dialog have no options; the only tunable is the 400-file cap, which is
a source constant (`MAX_FILES` in [`index.js`](index.js)).

## Troubleshooting

**The menu row is missing.** Restart DSH and hard-refresh the page. Confirm the bundle is
enabled in **Plugins** and that its row is active.

**The dialog offers "Delete permanently" but I expected archiving.** Archive Manager is
installed and provides permanent deletion; the plugin prefers it. Uninstall Archive Manager
to fall back to archiving.

**A file is listed but not deleted.** The row stays in the dialog with `FS_SANDBOX_DENIED`
(sandbox boundary), `FS_PERMISSION_DENIED`, or `FS_NOT_FOUND` (removed in the meantime).
Delete it manually or widen the sandbox for that workspace.

**Two delete entries.** This plugin's `Delete conversation…` and Archive Manager's own delete
coexist by design; only this one offers file cleanup.

## Development

```sh
git clone https://github.com/Biste-Wang/dsh-session-file-cleanup
cd dsh-session-file-cleanup
node test/host.test.mjs     # 12 Host tests, no DSH process needed
node --check index.js && node --check client.js
npm run pack:check          # what npm would publish
```

The tests drive the real route handler against a fake `ctx` and a fake filesystem, so they
cover path resolution, deduplication, the permanent/archive split, refusal handling, and
per-file failures.

| Path | Role |
|---|---|
| [`index.js`](index.js) | Host half: authenticated `POST /api/session-files` (`list`, `delete`) |
| [`client.js`](client.js) | Client half: session menu row, icon, checkbox dialog in `shell.overlay` |
| [`cordis.patch.yml`](cordis.patch.yml) | Inserts the Host row |
| [`locale/`](locale) | Plugin Manager title and description (en, zh) |
| [`icon.svg`](icon.svg) | Plugin icon |
| [`test/host.test.mjs`](test/host.test.mjs) | Host tests |

To try a change: edit the sources, restart DSH (Host half), hard-refresh the page (Client
half). Publishing steps: [PUBLISHING.md](PUBLISHING.md).

## Compatibility

Tested with DSH `0.2.2-rc.5` (Desktop profile). The bundle declares
`engines.dsh: >=0.2.2-rc.1 <0.3.0-0`; installation refuses a Host outside that range. It
depends only on stable Host services (`connection`, `sessionQuery`, `workspaceRegistry`,
`fs`) and Client services (`contextMenus`, `locale`, `slots`, `connection`).

## License

[MIT](LICENSE). Not an official DeepSeek product.