import { spawn } from 'node:child_process';
import * as vscode from 'vscode';
import { buildLaunchCommand } from './launch';
import { log } from './log';

/**
 * Opens a local file outside VS Code: in the given app, or in the
 * system default app for the file's extension when no app is given.
 */
export function openExternally(uri: vscode.Uri, appPath?: string): Promise<void> {
  if (uri.scheme !== 'file') {
    void vscode.window.showWarningMessage(
      `Double Click from IDE: only local files can be opened externally (got "${uri.scheme}").`,
    );
    return Promise.resolve();
  }

  const launch = buildLaunchCommand(process.platform, uri.fsPath, appPath);

  log.info(`launch: ${launch.command} ${launch.args.join(' ')}`);
  return new Promise((resolve) => {
    const child = spawn(launch.command, [...launch.args], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
      env: launch.env ? { ...process.env, ...launch.env } : process.env,
    });
    child.once('error', (error) => {
      log.error(`launch failed: ${error.message}`);
      const target = appPath?.trim() || 'the default app';
      void vscode.window.showErrorMessage(
        `Double Click from IDE: could not open "${uri.fsPath}" with ${target}: ${error.message}`,
      );
      resolve();
    });
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}
