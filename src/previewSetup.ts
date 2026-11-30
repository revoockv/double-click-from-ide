import * as vscode from 'vscode';
import { readSettings, SECTION } from './config';

/** Set once the extension has turned editor preview on by itself. */
const AUTO_ENABLED_KEY = 'previewAutoEnabled';

/** The settings level that holds `enablePreview: false`, so writing there really overrides it. */
function previewTarget(config: vscode.WorkspaceConfiguration): vscode.ConfigurationTarget {
  const inspected = config.inspect<boolean>('enablePreview');
  if (inspected?.workspaceFolderValue === false) {
    return vscode.ConfigurationTarget.WorkspaceFolder;
  }
  if (inspected?.workspaceValue === false) {
    return vscode.ConfigurationTarget.Workspace;
  }
  return vscode.ConfigurationTarget.Global;
}

async function enablePreview(config: vscode.WorkspaceConfiguration): Promise<void> {
  await config.update('enablePreview', true, previewTarget(config));
}

/**
 * Double-click detection needs editor preview. The first time it is off,
 * turn it on without asking so the extension works right after install;
 * `keepSingleClickTabs` keeps single clicks opening normal tabs. If the
 * user turns preview off again later, ask instead of overriding them.
 */
export async function ensurePreviewEnabled(context: vscode.ExtensionContext): Promise<void> {
  const config = vscode.workspace.getConfiguration('workbench.editor');
  const settings = readSettings();
  if (config.get<boolean>('enablePreview', true) || !settings.enabled) {
    return;
  }

  const singleClick = settings.keepSingleClickTabs
    ? 'Single clicks still open normal tabs.'
    : 'Single-click tabs are replaced by the next click.';

  if (!context.globalState.get<boolean>(AUTO_ENABLED_KEY)) {
    await enablePreview(config);
    await context.globalState.update(AUTO_ENABLED_KEY, true);
    void vscode.window.showInformationMessage(
      `Double Click Open turned on editor preview to detect double-clicks. ${singleClick}`,
    );
    return;
  }

  const enable = 'Enable';
  const choice = await vscode.window.showWarningMessage(
    `Double-click opening is paused: editor preview ("workbench.editor.enablePreview") is off. ${singleClick}`,
    enable,
    'Not Now',
  );
  if (choice === enable) {
    await enablePreview(config);
  }
}

/** Run the check again when the user turns the extension on. */
export function watchEnabledSetting(context: vscode.ExtensionContext): vscode.Disposable {
  return vscode.workspace.onDidChangeConfiguration((event) => {
    if (event.affectsConfiguration(`${SECTION}.enabled`) && readSettings().enabled) {
      void ensurePreviewEnabled(context);
    }
  });
}
