/**
 * Builds the OS command that opens a file in the app associated with its
 * extension (or in an explicitly chosen app).
 * Pure: no VS Code or Node process APIs, so it is unit-tested directly.
 */

export interface LaunchCommand {
  readonly command: string;
  readonly args: readonly string[];
  /** Extra environment variables for the spawned process. */
  readonly env?: Readonly<Record<string, string>>;
}

/** Env var that carries the file path to PowerShell, so no quoting is needed. */
export const WINDOWS_FILE_ENV = 'DOUBLE_CLICK_OPEN_FILE';

export function buildLaunchCommand(
  platform: NodeJS.Platform,
  filePath: string,
  appPath?: string,
): LaunchCommand {
  const app = appPath?.trim();

  if (platform === 'darwin') {
    // `open <file>` uses the LaunchServices default app for the extension;
    // `open -a` accepts both an .app bundle and a plain executable path.
    return app
      ? { command: 'open', args: ['-a', app, filePath] }
      : { command: 'open', args: [filePath] };
  }

  if (app) {
    return { command: app, args: [filePath] };
  }

  if (platform === 'win32') {
    // Invoke-Item runs ShellExecute: the app registered for the file extension.
    return {
      command: 'powershell.exe',
      args: [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `Invoke-Item -LiteralPath $env:${WINDOWS_FILE_ENV}`,
      ],
      env: { [WINDOWS_FILE_ENV]: filePath },
    };
  }

  // Linux and other Unix: default app from the MIME associations.
  return { command: 'xdg-open', args: [filePath] };
}
