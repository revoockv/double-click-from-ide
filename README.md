# Double Click Open

Double-click a file in the VS Code sidebar file tree to open it right away in the app your
system uses for that file type. Nothing else opens in between: no file manager, no
Windows Explorer, no Finder. A `.pdf` opens in your PDF viewer, a `.psd` in Photoshop, a `.docx` in Word. You can
also pick an app yourself, either for all files or for one extension.

## How it works

| You do | What happens |
| --- | --- |
| Single-click a file | VS Code shows it in a preview tab, as usual. |
| **Double-click a file** | The file opens in the external app, and the VS Code tab closes. |
| Right-click → **Open in Default App** | The file opens in the external app. |
| Right-click → **Set App Path...** | You choose the app for this extension or for all files. |

The app used for a file is chosen in this order:

1. `doubleClickOpen.appsByExtension` for the file's extension
2. `doubleClickOpen.appPath`
3. The system default app for the extension:
   - **macOS** – `open <file>` (LaunchServices)
   - **Windows** – `Invoke-Item` (ShellExecute, the app associated with the extension)
   - **Linux** – `xdg-open <file>`

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `doubleClickOpen.enabled` | `true` | Open files externally on double-click. |
| `doubleClickOpen.appPath` | `""` | App for all files. Empty means the system default app. |
| `doubleClickOpen.appsByExtension` | `{}` | App per extension, e.g. `{ ".pdf": "/Applications/Preview.app" }`. |
| `doubleClickOpen.includedExtensions` | `[]` | Only these extensions open externally. Empty means all. |
| `doubleClickOpen.excludedExtensions` | `[]` | These extensions never open externally. |
| `doubleClickOpen.closeEditorAfterOpen` | `true` | Close the tab that the double-click opened. |
| `doubleClickOpen.keepSingleClickTabs` | `true` | A single click opens a normal tab, not a preview the next click replaces. |
| `doubleClickOpen.doubleClickThreshold` | `500` | Longest time between the two clicks, in ms. |

Example: open only documents and images externally, and keep code in VS Code:

```jsonc
"doubleClickOpen.includedExtensions": [".pdf", ".docx", ".xlsx", ".png", ".jpg", ".psd"],
"doubleClickOpen.appsByExtension": {
  ".psd": "/Applications/Adobe Photoshop 2026/Adobe Photoshop 2026.app",
  ".png": "C:\\Program Files\\IrfanView\\i_view64.exe"
}
```

App path formats:

- **macOS** – an `.app` bundle (`/Applications/Preview.app`) or an executable.
- **Windows** – an `.exe` (`C:\Program Files\...\app.exe`).
- **Linux** – an executable (`/usr/bin/gimp`).

## Commands

- **Double Click Open: Open in Default App**
- **Double Click Open: Set App Path...** asks whether the app is for all files or for the current extension, then opens a file picker.
- **Double Click Open: Reset App Path to Default**

## Limitations

- VS Code has no double-click event for its sidebar file tree. The extension watches preview tabs instead: a
  preview tab that gets pinned within `doubleClickThreshold` ms counts as a double-click. Because
  of this:
  - `workbench.editor.enablePreview` must be on. If it is off, the extension turns it on the
    first time it runs and shows a short notice, so it works right after install. If you turn
    preview off again later, the extension asks before turning it back on. Uninstalling the
    extension leaves preview on.
  - If you turned preview off to keep single-click tabs, leave `keepSingleClickTabs` on. A tab
    opened by a single click becomes a normal tab once the double-click window is over (about
    0.5 s).
  - The same goes for any preview tab you leave open longer than that window, for example while
    browsing Quick Open results.
  - A file that is already open in a pinned tab is not detected.
- Only local files (`file:` scheme). Files in Remote SSH, WSL or containers can't be opened by a
  local app.

## Development

```sh
npm ci
npm run lint
npm test            # compiles, then runs node:test unit tests
npm run package     # builds the .vsix
```

Press <kbd>F5</kbd> in VS Code to start an Extension Development Host.

## Git rules

These rules are the same as in
[revoockv-flutter-clean-arch](https://github.com/revoockv/revoockv-flutter-clean-arch).

- **Branches:** `feature/`, `fix/`, `refactor/`, `docs/`, `test/`, `style/` or `hotfix/`, followed
  by `<num>-<kebab-name>` (e.g. `feature/001-user-profile`), plus `release/X.Y.Z`. Branches start
  from `develop`; hotfixes start from `main`.
- **Commits:** `[TYPE-NUM] short imperative description`, where NUM is the branch number, e.g.
  `[FEAT-003] open file externally on explorer double-click`. Releases use `[RELEASE-X.Y.Z] …`.
  Subjects are at most 72 characters. Merges use `--no-ff` with a message in the same format.
- **Tags:** annotated, `vX.Y.Z`.

Turn on the local check once per clone:

```sh
git config core.hooksPath .githooks
```

CI runs the same check (`scripts/check-git-rules.mjs`) on every push and pull request.

## CI/CD

- **`ci.yml`** runs on every push and pull request:
  - git rules
  - lint and unit tests on Ubuntu, macOS and Windows
  - a `.vsix` build, uploaded as a workflow artifact
- **`release.yml`** runs on a `vX.Y.Z` tag:
  1. Runs the tests and checks that the tag matches `package.json`.
  2. Creates a GitHub release with the `.vsix` and the `CHANGELOG.md` notes.
  3. Publishes to the VS Code Marketplace (`VSCE_PAT` secret) and to Open VSX (`OVSX_PAT`
     secret), but only when those secrets are set.

## License

MIT
