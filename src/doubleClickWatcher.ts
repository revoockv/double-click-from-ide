import * as vscode from 'vscode';
import { readSettings } from './config';
import { DoubleClickDetector } from './doubleClickDetector';
import { shouldOpenExternally } from './fileFilter';
import { log } from './log';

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

function describe(tab: vscode.Tab): string {
  const kind = (tab.input as object | undefined)?.constructor?.name ?? 'none';
  return `${tab.label} [${kind}] preview=${tab.isPreview} active=${tab.isActive} uri=${tabUri(tab)?.toString() ?? '-'}`;
}

/**
 * Turns the active preview tab showing `key` into a normal tab, so a single
 * click behaves as with "workbench.editor.enablePreview": false.
 */
async function keepPreviewTab(key: string): Promise<void> {
  const tab = vscode.window.tabGroups.activeTabGroup.activeTab;
  log.info(`keep: active tab ${tab ? describe(tab) : 'none'}`);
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
    event.opened.forEach((tab) => log.info(`opened: ${describe(tab)}`));
    event.changed.forEach((tab) => log.info(`changed: ${describe(tab)}`));
    event.closed.forEach((tab) => log.info(`closed: ${describe(tab)}`));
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
      if (!uri || tab.isPreview) {
        continue;
      }
      if (!detector.pinned(uri.toString())) {
        log.info(`pinned, not a double-click: ${uri.toString()}`);
        continue;
      }

      const settings = readSettings();
      log.info(`double-click: ${uri.toString()}`);
      if (
        !settings.enabled ||
        uri.scheme !== 'file' ||
        !shouldOpenExternally(uri.fsPath, settings.includedExtensions, settings.excludedExtensions)
      ) {
        log.info('skipped by settings (enabled, scheme or extension filters)');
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
