import * as vscode from 'vscode';

export const SECTION = 'doubleClickOpen';

export interface Settings {
  readonly enabled: boolean;
  readonly doubleClickThreshold: number;
  readonly closeEditorAfterOpen: boolean;
  readonly keepSingleClickTabs: boolean;
  readonly includedExtensions: readonly string[];
  readonly excludedExtensions: readonly string[];
  readonly appPath: string;
  readonly appsByExtension: Readonly<Record<string, string>>;
}

export function readSettings(): Settings {
  const config = vscode.workspace.getConfiguration(SECTION);
  return {
    enabled: config.get<boolean>('enabled', true),
    doubleClickThreshold: config.get<number>('doubleClickThreshold', 500),
    closeEditorAfterOpen: config.get<boolean>('closeEditorAfterOpen', true),
    keepSingleClickTabs: config.get<boolean>('keepSingleClickTabs', true),
    includedExtensions: config.get<string[]>('includedExtensions', []),
    excludedExtensions: config.get<string[]>('excludedExtensions', []),
    appPath: config.get<string>('appPath', ''),
    appsByExtension: config.get<Record<string, string>>('appsByExtension', {}),
  };
}

export async function writeGlobal(key: string, value: unknown): Promise<void> {
  await vscode.workspace
    .getConfiguration(SECTION)
    .update(key, value, vscode.ConfigurationTarget.Global);
}
