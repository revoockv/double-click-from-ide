import * as vscode from 'vscode';

/** "Double Click Open" output channel; VS Code also writes it to the extension host log folder. */
export const log = vscode.window.createOutputChannel('Double Click Open', { log: true });
