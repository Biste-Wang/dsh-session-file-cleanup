# Changelog

All notable changes to this project are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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

[1.0.0]: https://github.com/Biste-Wang/dsh-session-file-cleanup/releases/tag/v1.0.0