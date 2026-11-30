import * as vscode from 'vscode';
import { openExternally } from './opener';

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand(
      'doubleClickOpen.openInDefaultApp',
      (uri?: vscode.Uri) => {
        const target = uri ?? vscode.window.activeTextEditor?.document.uri;
        if (!target) {
          void vscode.window.showInformationMessage('Double Click Open: no file selected.');
          return;
        }
        return openExternally(target);
      },
    ),
  );
}

export function deactivate(): void {
  // Nothing to clean up: disposables are owned by the extension context.
}
