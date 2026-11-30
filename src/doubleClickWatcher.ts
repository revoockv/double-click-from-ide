import * as vscode from 'vscode';
import { readSettings } from './config';
import { DoubleClickDetector } from './doubleClickDetector';
import { shouldOpenExternally } from './fileFilter';

/** URI shown by a tab, for the editor kinds that show one file. */
function tabUri(tab: vscode.Tab): vscode.Uri | undefined {
  const input = tab.input;
  if (
    input instanceof vscode.TabInputText ||
    input instanceof vscode.TabInputCustom ||
    input instanceof vscode.TabInputNotebook
  ) {
    return input.uri;
  }
  return undefined;
}

/**
 * Watches editor tabs and opens a file externally when its entry in the
 * sidebar file tree is double-clicked.
 */
export function watchDoubleClicks(
  open: (uri: vscode.Uri) => Promise<void>,
): vscode.Disposable {
  const detector = new DoubleClickDetector(() => readSettings().doubleClickThreshold);

  return vscode.window.tabGroups.onDidChangeTabs(async (event) => {
    for (const tab of event.closed) {
      const uri = tabUri(tab);
      if (uri) {
        detector.closed(uri.toString());
      }
    }

    for (const tab of event.opened) {
      const uri = tabUri(tab);
      if (uri && tab.isPreview) {
        detector.previewOpened(uri.toString());
      }
    }

    for (const tab of event.changed) {
      const uri = tabUri(tab);
      if (!uri || tab.isPreview || !detector.pinned(uri.toString())) {
        continue;
      }

      const settings = readSettings();
      if (
        !settings.enabled ||
        uri.scheme !== 'file' ||
        !shouldOpenExternally(uri.fsPath, settings.includedExtensions, settings.excludedExtensions)
      ) {
        continue;
      }

      await open(uri);
      if (settings.closeEditorAfterOpen) {
        await vscode.window.tabGroups.close(tab);
      }
    }
  });
}

/** Double-click detection relies on preview tabs; tell the user once if they are off. */
export function warnIfPreviewDisabled(): void {
  const previewEnabled = vscode.workspace
    .getConfiguration('workbench.editor')
    .get<boolean>('enablePreview', true);
  if (!previewEnabled && readSettings().enabled) {
    void vscode.window.showWarningMessage(
      'Double Click Open needs "workbench.editor.enablePreview" to tell a double-click from a single click.',
    );
  }
}
