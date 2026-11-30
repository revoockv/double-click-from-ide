import * as vscode from 'vscode';
import { readSettings } from './config';
import { DoubleClickDetector } from './doubleClickDetector';
import { shouldOpenExternally } from './fileFilter';

/** Extra wait after the double-click window before a single click's tab is kept. */
const KEEP_DELAY_MARGIN_MS = 50;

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
 * Turns the active preview tab showing `key` into a normal tab, so a single
 * click behaves as with "workbench.editor.enablePreview": false.
 */
async function keepPreviewTab(key: string): Promise<void> {
  const tab = vscode.window.tabGroups.activeTabGroup.activeTab;
  if (tab?.isPreview && tabUri(tab)?.toString() === key) {
    await vscode.commands.executeCommand('workbench.action.keepEditor');
  }
}

/**
 * Watches editor tabs and opens a file externally when its entry in the
 * sidebar file tree is double-clicked.
 */
export function watchDoubleClicks(
  open: (uri: vscode.Uri) => Promise<void>,
): vscode.Disposable {
  const detector = new DoubleClickDetector(() => readSettings().doubleClickThreshold);
  const timers = new Set<NodeJS.Timeout>();

  function keepAfterWindow(key: string, delayMs: number): void {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (detector.expired(key)) {
        void keepPreviewTab(key);
      }
    }, delayMs);
    timers.add(timer);
  }

  const listener = vscode.window.tabGroups.onDidChangeTabs(async (event) => {
    for (const tab of event.closed) {
      const uri = tabUri(tab);
      if (uri) {
        detector.closed(uri.toString());
      }
    }

    for (const tab of event.opened) {
      const uri = tabUri(tab);
      if (!uri || !tab.isPreview) {
        continue;
      }
      detector.previewOpened(uri.toString());
      const settings = readSettings();
      if (settings.enabled && settings.keepSingleClickTabs) {
        keepAfterWindow(uri.toString(), settings.doubleClickThreshold + KEEP_DELAY_MARGIN_MS);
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

  return new vscode.Disposable(() => {
    listener.dispose();
    timers.forEach(clearTimeout);
    timers.clear();
  });
}

/**
 * Double-click detection relies on preview tabs. When they are off, offer to
 * turn them on; single-click tabs are still kept by `keepSingleClickTabs`.
 */
export async function offerToEnablePreview(): Promise<void> {
  const editorConfig = vscode.workspace.getConfiguration('workbench.editor');
  if (editorConfig.get<boolean>('enablePreview', true) || !readSettings().enabled) {
    return;
  }

  const enable = 'Enable';
  const message = readSettings().keepSingleClickTabs
    ? 'A single click will still open a normal tab, as now.'
    : 'Single-click tabs will be replaced by the next click.';
  const choice = await vscode.window.showWarningMessage(
    `Double Click Open needs editor preview ("workbench.editor.enablePreview") to tell a double-click from a single click. ${message}`,
    enable,
    'Not Now',
  );
  if (choice !== enable) {
    return;
  }

  // Write where the "false" comes from, so it is really overridden.
  const inspected = editorConfig.inspect<boolean>('enablePreview');
  const target =
    inspected?.workspaceFolderValue === false
      ? vscode.ConfigurationTarget.WorkspaceFolder
      : inspected?.workspaceValue === false
        ? vscode.ConfigurationTarget.Workspace
        : vscode.ConfigurationTarget.Global;
  await editorConfig.update('enablePreview', true, target);
}
