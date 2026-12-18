# Changelog

All notable changes to this project are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-18

### Changed

- Requires DSH `^0.3.0-rc.2` (`engines.dsh`). DSH 0.2.x is no longer claimed; users still on
  0.2.2-rc.5 keep the 1.0.0 release.
- Verified against DSH 0.3.0-rc.2 (Desktop profile): the Host row activates, and the Client
  menu row, icon, and dialog register. The APIs this plugin uses are unchanged in 0.3.0 —
  `connection.fetch`, `sessionQuery.readSession`, `workspaceChanges.summary`, `ctx.fs`,
  `contextMenus`, `slots`, and `locale` — as are the `tool/call`, `workspace/changes`,
  `working-directory/change`, and `deliverables/presented` events.
- No code change was needed for the React 19 client runtime; the bundle still takes React
  from the browser module table.
- The `workspace/changes` recorder now abandons a git command after 3 s by default, so a slow
  repository can list fewer shell-created files.

### Fixed

- The dialog backdrop opts back into pointer events (`pointer-events: auto`), so the dialog
  stays clickable inside the click-through `shell.overlay` layer and under the list-slot item
  roots introduced in DSH 0.2.3.

## [1.0.0] - 2026-11-30

### Added

- `Delete conversation…` row in a conversation's sidebar `⋯` menu.
- Checkbox dialog listing every file the conversation wrote or changed, with a live
  `n of m` count and a **Select all / Clear all** shortcut.
- File discovery from the Session log: `workspace/changes` per-turn records,
  `write` / `edit` / `str_replace_editor` / `apply_patch` targets, and
  `deliverables/presented` files, resolved against the working directory in effect at
  that point of the log.
- Permanent conversation deletion through the Archive Manager's
  `workspaceRegistry.deleteSession` capability when that plugin is installed, with an
  archive fallback otherwise and a dialog that states which one applies.
- Per-file failure reporting for sandbox-denied, permission-denied, and vanished files.
- Host tests covering path resolution, deduplication, ordering, the permanent/archive
  split, refusal handling, and request validation.

[1.1.0]: https://github.com/Biste-Wang/dsh-session-file-cleanup/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Biste-Wang/dsh-session-file-cleanup/releases/tag/v1.0.0