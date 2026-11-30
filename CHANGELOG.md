# Changelog

## [0.1.0] - 2026-11-30

### Added

- A double-click on a file in the VS Code sidebar file tree opens it in the system default app for its extension.
- `doubleClickOpen.appPath` and `doubleClickOpen.appsByExtension` choose a custom app for all
  files or for one extension.
- Commands: **Open in Default App**, **Set App Path...** and **Reset App Path to Default**.
- Extension filters (`includedExtensions` and `excludedExtensions`), a click threshold, and an
  option to close the tab after opening.
- CI (git rules, lint and tests on 3 OSes, VSIX build) and a tag-driven release workflow.
