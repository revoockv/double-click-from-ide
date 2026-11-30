import * as vscode from 'vscode';

/** "Double Click from IDE" output channel; VS Code also writes it to the extension host log folder. */
export const log = vscode.window.createOutputChannel('Double Click from IDE', { log: true });
