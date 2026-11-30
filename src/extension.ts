import * as vscode from 'vscode';
import { resetAppPath, setAppPath } from './appPathCommands';
import { resolveAppPath } from './appResolver';
import { readSettings } from './config';
import { watchDoubleClicks } from './doubleClickWatcher';
import { log } from './log';
import { openExternally } from './opener';
import { ensurePreviewEnabled, watchEnabledSetting } from './previewSetup';

/** Opens a file with the app from the settings, or the system default app. */
function openWithConfiguredApp(uri: vscode.Uri): Promise<void> {
  const settings = readSettings();
  return openExternally(uri, resolveAppPath(uri.fsPath, settings.appPath, settings.appsByExtension));
}

export function activate(context: vscode.ExtensionContext): void {
  log.info(`activated, version ${context.extension.packageJSON.version}`);
  context.subscriptions.push(
    log,
    vscode.commands.registerCommand(
      'doubleClickFromIde.openInDefaultApp',
      (uri?: vscode.Uri) => {
        const target = uri ?? vscode.window.activeTextEditor?.document.uri;
        if (!target) {
          void vscode.window.showInformationMessage('Double Click from IDE: no file selected.');
          return;
        }
        return openWithConfiguredApp(target);
      },
    ),
    vscode.commands.registerCommand('doubleClickFromIde.setAppPath', setAppPath),
    vscode.commands.registerCommand('doubleClickFromIde.resetAppPath', resetAppPath),
    watchDoubleClicks(openWithConfiguredApp),
    watchEnabledSetting(context),
  );
  void ensurePreviewEnabled(context);
}

export function deactivate(): void {
  // Nothing to clean up: disposables are owned by the extension context.
}
