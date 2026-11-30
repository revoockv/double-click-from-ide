import * as vscode from 'vscode';
import { readSettings, writeGlobal } from './config';
import { extensionOf, normalizeExtension } from './fileFilter';

type Scope = { kind: 'all' } | { kind: 'extension'; extension: string };

async function pickScope(uri: vscode.Uri | undefined): Promise<Scope | undefined> {
  const extension = uri ? extensionOf(uri.fsPath) : '';
  if (!extension) {
    return { kind: 'all' };
  }
  const choice = await vscode.window.showQuickPick(
    [
      { label: `Only ${extension} files`, scope: { kind: 'extension', extension } as Scope },
      { label: 'All files', scope: { kind: 'all' } as Scope },
    ],
    { placeHolder: 'Which files should use this setting?' },
  );
  return choice?.scope;
}

async function pickApp(): Promise<string | undefined> {
  const isMac = process.platform === 'darwin';
  const picked = await vscode.window.showOpenDialog({
    title: 'Choose the app to open files with',
    openLabel: 'Use This App',
    canSelectFiles: true,
    // On macOS an .app bundle is a folder.
    canSelectFolders: isMac,
    canSelectMany: false,
    defaultUri: isMac ? vscode.Uri.file('/Applications') : undefined,
    filters: process.platform === 'win32' ? { Programs: ['exe', 'bat', 'cmd'] } : undefined,
  });
  return picked?.[0]?.fsPath;
}

/** "Set App Path…": choose an app for all files or for one extension. */
export async function setAppPath(uri?: vscode.Uri): Promise<void> {
  const target = uri ?? vscode.window.activeTextEditor?.document.uri;
  const scope = await pickScope(target);
  if (!scope) {
    return;
  }
  const app = await pickApp();
  if (!app) {
    return;
  }

  if (scope.kind === 'all') {
    await writeGlobal('appPath', app);
    void vscode.window.showInformationMessage(`Double Click from IDE: all files now open with ${app}.`);
    return;
  }

  const apps = { ...readSettings().appsByExtension, [scope.extension]: app };
  await writeGlobal('appsByExtension', apps);
  void vscode.window.showInformationMessage(
    `Double Click from IDE: ${scope.extension} files now open with ${app}.`,
  );
}

/** "Reset App Path": go back to the system default app. */
export async function resetAppPath(uri?: vscode.Uri): Promise<void> {
  const target = uri ?? vscode.window.activeTextEditor?.document.uri;
  const scope = await pickScope(target);
  if (!scope) {
    return;
  }

  if (scope.kind === 'all') {
    await writeGlobal('appPath', undefined);
    void vscode.window.showInformationMessage(
      'Double Click from IDE: files open with the system default app again.',
    );
    return;
  }

  const apps = { ...readSettings().appsByExtension };
  for (const key of Object.keys(apps)) {
    if (normalizeExtension(key) === scope.extension) {
      delete apps[key];
    }
  }
  await writeGlobal('appsByExtension', Object.keys(apps).length ? apps : undefined);
  void vscode.window.showInformationMessage(
    `Double Click from IDE: ${scope.extension} files open with the default app again.`,
  );
}
