/**
 * Builds the OS commands that open a file in the app associated with its
 * extension (or in an explicitly chosen app).
 * Pure: no VS Code or Node process APIs, so it is unit-tested directly.
 */

export interface LaunchCommand {
  readonly command: string;
  readonly args: readonly string[];
  /** Extra environment variables for the spawned process. */
  readonly env?: Readonly<Record<string, string>>;
  /**
   * Wait for the command to exit and treat a non-zero exit code as a
   * failure. Used for launchers that hand the file over and exit at once.
   */
  readonly waitForExit?: boolean;
  /** Pass `args` to the Windows command line as they are, without quoting. */
  readonly verbatim?: boolean;
}

/** Env var that carries the file path to PowerShell, so no quoting is needed. */
export const WINDOWS_FILE_ENV = 'DOUBLE_CLICK_FROM_IDE_FILE';

/**
 * Commands to try in order: the first one that succeeds opens the file.
 */
export function buildLaunchCommands(
  platform: NodeJS.Platform,
  filePath: string,
  appPath?: string,
): readonly LaunchCommand[] {
  const app = appPath?.trim();

  if (platform === 'darwin') {
    // `open <file>` uses the LaunchServices default app for the extension;
    // `open -a` accepts both an .app bundle and a plain executable path.
    return [
      app
        ? { command: 'open', args: ['-a', app, filePath], waitForExit: true }
        : { command: 'open', args: [filePath], waitForExit: true },
    ];
  }

  if (app) {
    return [{ command: app, args: [filePath] }];
  }

  if (platform === 'win32') {
    return [
      // Invoke-Item runs ShellExecute: the app registered for the extension.
      {
        command: 'powershell.exe',
        args: [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-Command',
          `Invoke-Item -LiteralPath $env:${WINDOWS_FILE_ENV}`,
        ],
        env: { [WINDOWS_FILE_ENV]: filePath },
        waitForExit: true,
      },
      // Fallback: `start` also runs ShellExecute. Windows paths cannot
      // contain a double quote, so quoting the path is enough.
      {
        command: 'cmd.exe',
        args: ['/d', '/c', 'start', '""', `"${filePath}"`],
        waitForExit: true,
        verbatim: true,
      },
    ];
  }

  // Linux and other Unix: default app from the MIME associations.
  return [{ command: 'xdg-open', args: [filePath], waitForExit: true }];
}
