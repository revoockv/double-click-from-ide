# Changelog

## [Unreleased]

### Fixed

- A double-click on a file that is already open in a normal tab is now caught: the tab is
  reopened as a preview on the first click (`handleOpenTabs`).
- A double-click on a preview that has been open for a long time is now caught as well.

### Removed

- `keepSingleClickTabs`. It made single-clicked files normal tabs, and later double-clicks on
  them were lost.

## [0.3.0] - 2026-11-30

### Changed

- Works right after install. If editor preview is off, the extension turns it on the first time it
  runs and shows a short notice, instead of asking. Single clicks still open normal tabs
  (`keepSingleClickTabs`).
- If preview is turned off again later, the extension asks with an **Enable** button instead of
  overriding the user's choice.

## [0.2.0] - 2026-11-30

### Added

- `doubleClickOpen.keepSingleClickTabs` (on by default): a single click opens a normal tab, as
  with `workbench.editor.enablePreview: false`, and a double-click still opens the file
  externally.
- When editor preview is off, the extension offers to turn it on with an **Enable** button.

## [0.1.0] - 2026-11-30

### Added

- A double-click on a file in the VS Code sidebar file tree opens it in the system default app for its extension.
- `doubleClickOpen.appPath` and `doubleClickOpen.appsByExtension` choose a custom app for all
  files or for one extension.
- Commands: **Open in Default App**, **Set App Path...** and **Reset App Path to Default**.
- Extension filters (`includedExtensions` and `excludedExtensions`), a click threshold, and an
  option to close the tab after opening.
- CI (git rules, lint and tests on 3 OSes, VSIX build) and a tag-driven release workflow.
