import * as vscode from 'vscode';
import { readSettings, Settings } from './config';
import { shouldOpenExternally } from './fileFilter';
import { log } from './log';
import { TabStates } from './tabStates';

/** Typing in a preview pins it too; wait this long for the dirty state to show up. */
const EDIT_SETTLE_MS = 50;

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
  return `${tab.label} preview=${tab.isPreview} active=${tab.isActive} dirty=${tab.isDirty}`;
}

function opensExternally(uri: vscode.Uri, settings: Settings): boolean {
  return (
    settings.enabled &&
    uri.scheme === 'file' &&
    shouldOpenExternally(uri.fsPath, settings.includedExtensions, settings.excludedExtensions)
  );
}

function findTab(key: string, viewColumn: vscode.ViewColumn): vscode.Tab | undefined {
  return vscode.window.tabGroups.all
    .find((group) => group.viewColumn === viewColumn)
    ?.tabs.find((tab) => tabUri(tab)?.toString() === key);
}

function isDirty(tab: vscode.Tab, key: string): boolean {
  return (
    tab.isDirty ||
    vscode.workspace.textDocuments.some((doc) => doc.uri.toString() === key && doc.isDirty)
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Closes a normal tab and opens the same file as a preview at the same
 * place, keeping the cursor. Returns false when the tab could not be closed.
 */
async function reopenAsPreview(tab: vscode.Tab, uri: vscode.Uri): Promise<boolean> {
  const viewColumn = tab.group.viewColumn;
  const index = tab.group.tabs.indexOf(tab);
  const input = tab.input;
  const editor = vscode.window.visibleTextEditors.find(
    (e) => e.document.uri.toString() === uri.toString() && e.viewColumn === viewColumn,
  );
  const options: vscode.TextDocumentShowOptions = {
    preview: true,
    preserveFocus: true,
    viewColumn,
    selection: editor?.selection,
  };

  if (!(await vscode.window.tabGroups.close(tab, true))) {
    return false;
  }
  if (input instanceof vscode.TabInputCustom) {
    await vscode.commands.executeCommand('vscode.openWith', uri, input.viewType, options);
  } else if (input instanceof vscode.TabInputNotebook) {
    await vscode.commands.executeCommand('vscode.openWith', uri, input.notebookType, options);
  } else {
    // vscode.open also handles binary files that have no text editor.
    await vscode.commands.executeCommand('vscode.open', uri, options);
  }

  if (vscode.window.tabGroups.activeTabGroup.viewColumn === viewColumn) {
    await vscode.commands.executeCommand('moveActiveEditor', {
      to: 'position',
      by: 'tab',
      value: index + 1,
    });
  }
  return true;
}

/**
 * Watches editor tabs and opens a file externally when it is double-clicked
 * in the sidebar file tree.
 *
 * - A file without a tab: the first click opens a preview, the second pins
 *   it. Such a pin (not caused by an edit) is the double-click.
 * - A file already in a normal tab: the first click only activates that
 *   tab, so the second click would be lost. The tab is reopened as a
 *   preview right away; if no second click comes within
 *   `doubleClickThreshold`, it becomes a normal tab again.
 */
export function watchDoubleClicks(
  open: (uri: vscode.Uri) => Promise<void>,
): vscode.Disposable {
  const states = new TabStates();
  const reopening = new Set<string>();
  const timers = new Set<NodeJS.Timeout>();

  function later(ms: number, run: () => Promise<void>): void {
    const timer = setTimeout(() => {
      timers.delete(timer);
      void run();
    }, ms);
    timers.add(timer);
  }

  async function onDoubleClick(tab: vscode.Tab, uri: vscode.Uri): Promise<void> {
    const key = uri.toString();
    const viewColumn = tab.group.viewColumn;
    await delay(EDIT_SETTLE_MS);
    const current = findTab(key, viewColumn) ?? tab;
    if (isDirty(current, key)) {
      log.debug(`pinned by an edit, not a double-click: ${key}`);
      return;
    }
    const settings = readSettings();
    if (!opensExternally(uri, settings)) {
      log.debug(`double-click, but settings keep it in VS Code: ${key}`);
      return;
    }

    log.info(`double-click: ${key}`);
    await open(uri);
    if (settings.closeEditorAfterOpen) {
      await vscode.window.tabGroups.close(current, true);
    }
  }

  async function makeDoubleClickable(tab: vscode.Tab, uri: vscode.Uri): Promise<void> {
    const key = uri.toString();
    const viewColumn = tab.group.viewColumn;
    log.debug(`reopen as preview to catch a double-click: ${key}`);

    reopening.add(key);
    let reopened = false;
    try {
      reopened = await reopenAsPreview(tab, uri);
    } catch (error) {
      log.error(`reopen failed: ${String(error)}`);
    } finally {
      reopening.delete(key);
    }
    if (!reopened) {
      return;
    }

    // No second click came: make it a normal tab again, as it was.
    later(readSettings().doubleClickThreshold, async () => {
      const current = findTab(key, viewColumn);
      const group = vscode.window.tabGroups.activeTabGroup;
      if (current?.isPreview && group.viewColumn === viewColumn && group.activeTab === current) {
        log.debug(`no second click, keep as a normal tab: ${key}`);
        states.expectSelfPin(key);
        await vscode.commands.executeCommand('workbench.action.keepEditor');
      }
    });
  }

  const listener = vscode.window.tabGroups.onDidChangeTabs((event) => {
    for (const tab of event.closed) {
      const uri = tabUri(tab);
      log.trace(`closed: ${describe(tab)}`);
      if (uri && !reopening.has(uri.toString())) {
        states.closed(uri.toString());
      }
    }

    for (const tab of event.opened) {
      const uri = tabUri(tab);
      log.trace(`opened: ${describe(tab)}`);
      if (uri) {
        states.update(uri.toString(), tab.isPreview);
        if (tab.isActive) {
          states.activated(tab.group.viewColumn, uri.toString());
        }
      }
    }

    for (const tab of event.changed) {
      const uri = tabUri(tab);
      log.trace(`changed: ${describe(tab)}`);
      if (!uri) {
        continue;
      }
      const key = uri.toString();
      const cause = states.update(key, tab.isPreview);
      const becameActive = tab.isActive && states.activated(tab.group.viewColumn, key);

      if (cause === 'double-click') {
        void onDoubleClick(tab, uri);
        continue;
      }
      if (cause === 'self' || !becameActive || tab.isPreview || tab.isPinned || reopening.size > 0) {
        continue;
      }

      const settings = readSettings();
      if (settings.handleOpenTabs && opensExternally(uri, settings) && !isDirty(tab, key)) {
        void makeDoubleClickable(tab, uri);
      }
    }
  });

  return new vscode.Disposable(() => {
    listener.dispose();
    timers.forEach(clearTimeout);
    timers.clear();
  });
}
