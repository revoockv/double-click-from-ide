import { spawn } from 'node:child_process';
import * as vscode from 'vscode';
import { buildLaunchCommands, LaunchCommand } from './launch';
import { log } from './log';

/** A launcher that hands the file over should exit long before this. */
const EXIT_TIMEOUT_MS = 20_000;

/** Runs one launch command; resolves with an error message, or undefined on success. */
function run(launch: LaunchCommand): Promise<string | undefined> {
  return new Promise((resolve) => {
    const child = spawn(launch.command, [...launch.args], {
      // A launcher we wait for stays attached so its exit code and errors reach us;
      // a chosen app runs on its own and outlives VS Code.
      detached: !launch.waitForExit,
      stdio: launch.waitForExit ? ['ignore', 'ignore', 'pipe'] : 'ignore',
      windowsHide: true,
      windowsVerbatimArguments: launch.verbatim ?? false,
      env: launch.env ? { ...process.env, ...launch.env } : process.env,
    });

    let settled = false;
    const finish = (error?: string) => {
      if (!settled) {
        settled = true;
        resolve(error);
      }
    };

    child.once('error', (error) => finish(error.message));

    if (!launch.waitForExit) {
      child.once('spawn', () => {
        child.unref();
        finish();
      });
      return;
    }

    let stderr = '';
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    const timer = setTimeout(() => {
      child.kill();
      finish(`${launch.command} did not exit within ${EXIT_TIMEOUT_MS / 1000} s`);
    }, EXIT_TIMEOUT_MS);
    child.once('close', (code) => {
      clearTimeout(timer);
      finish(code === 0 ? undefined : `${launch.command} exited with code ${code}: ${stderr.trim()}`);
    });
  });
}

/**
 * Opens a local file outside VS Code: in the given app, or in the
 * system default app for the file's extension when no app is given.
 */
export async function openExternally(uri: vscode.Uri, appPath?: string): Promise<void> {
  if (uri.scheme !== 'file') {
    void vscode.window.showWarningMessage(
      `Double Click from IDE: only local files can be opened externally (got "${uri.scheme}").`,
    );
    return;
  }

  const errors: string[] = [];
  for (const launch of buildLaunchCommands(process.platform, uri.fsPath, appPath)) {
    log.info(`launch: ${launch.command} ${launch.args.join(' ')}`);
    const error = await run(launch);
    if (!error) {
      return;
    }
    log.error(`launch failed: ${error}`);
    errors.push(error);
  }

  const target = appPath?.trim() || 'the default app';
  void vscode.window.showErrorMessage(
    `Double Click from IDE: could not open "${uri.fsPath}" with ${target}. ${errors.at(-1) ?? ''}`,
  );
}
