import * as vscode from 'vscode';

export const SECTION = 'doubleClickOpen';

export interface Settings {
  readonly enabled: boolean;
  readonly doubleClickThreshold: number;
  readonly closeEditorAfterOpen: boolean;
  readonly includedExtensions: readonly string[];
  readonly excludedExtensions: readonly string[];
}

export function readSettings(): Settings {
  const config = vscode.workspace.getConfiguration(SECTION);
  return {
    enabled: config.get<boolean>('enabled', true),
    doubleClickThreshold: config.get<number>('doubleClickThreshold', 500),
    closeEditorAfterOpen: config.get<boolean>('closeEditorAfterOpen', true),
    includedExtensions: config.get<string[]>('includedExtensions', []),
    excludedExtensions: config.get<string[]>('excludedExtensions', []),
  };
}
