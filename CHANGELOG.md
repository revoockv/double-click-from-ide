# Changelog

## [Unreleased]

## [0.1.2] - 2026-12-01

### Changed

- README: an **Install from VS Code Marketplace** button, version and installs badges, and install
  steps that start with the Marketplace.

## [0.1.1] - 2026-12-01

### Fixed

- Windows: files did not open at all, not even from the right-click menu. The extension now waits
  for the launcher, falls back to `cmd /c start` when PowerShell fails, and shows an error
  message if nothing could open the file.

### Changed

- CI runs on Ubuntu and Windows; macOS is tested locally by a `pre-push` hook.

## [0.1.0] - 2026-11-30

### Added

- A double-click on a file in the VS Code sidebar file tree opens it in the system default app for
  its extension. A PDF opens in your PDF viewer, an `.xlsx` in your spreadsheet app, an `.html`
  in your browser. The VS Code tab closes afterwards.
- The double-click is also caught on a file that is already open in a normal tab
  (`handleOpenTabs`).
- Works right after install. If editor preview is off, the extension turns it on the first time it
  runs and shows a short notice.
- `doubleClickFromIde.appPath` and `doubleClickFromIde.appsByExtension` choose a custom app for all
  files or for one extension.
- Commands: **Open in Default App**, **Set App Path...** and **Reset App Path to Default**.
- Extension filters (`includedExtensions` and `excludedExtensions`), and an option to close the tab
  after opening.
- An extension icon.
- CI (git rules, lint and tests on 3 OSes, VSIX build) and a tag-driven release workflow.
