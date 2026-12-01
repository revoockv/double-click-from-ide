import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { buildLaunchCommands, LaunchCommand, WINDOWS_FILE_ENV } from '../launch';

describe('buildLaunchCommands', () => {
  it('opens with the macOS default app for the extension', () => {
    assert.deepEqual(buildLaunchCommands('darwin', '/docs/a.pdf'), [
      { command: 'open', args: ['/docs/a.pdf'], waitForExit: true },
    ]);
  });

  it('opens with a chosen macOS app', () => {
    assert.deepEqual(buildLaunchCommands('darwin', '/docs/a.pdf', '/Applications/Preview.app'), [
      { command: 'open', args: ['-a', '/Applications/Preview.app', '/docs/a.pdf'], waitForExit: true },
    ]);
  });

  it('opens with the Windows associated app through ShellExecute, path passed by env', () => {
    const [powershell] = buildLaunchCommands('win32', 'C:\\docs\\a & b.pdf');
    assert.equal(powershell.command, 'powershell.exe');
    assert.ok(powershell.args.at(-1)?.includes('Invoke-Item -LiteralPath'));
    assert.ok(!powershell.args.join(' ').includes('a & b'), 'path must not be in the command line');
    assert.deepEqual(powershell.env, { [WINDOWS_FILE_ENV]: 'C:\\docs\\a & b.pdf' });
    assert.equal(powershell.waitForExit, true);
  });

  it('falls back to cmd start on Windows, with the path quoted', () => {
    const [, cmd] = buildLaunchCommands('win32', 'C:\\docs\\a & b.pdf');
    assert.equal(cmd.command, 'cmd.exe');
    assert.deepEqual(cmd.args, ['/d', '/c', 'start', '""', '"C:\\docs\\a & b.pdf"']);
    assert.equal(cmd.verbatim, true);
  });

  it('never uses explorer.exe on Windows', () => {
    for (const launch of buildLaunchCommands('win32', 'C:\\a.pdf')) {
      assert.notEqual(launch.command, 'explorer.exe');
    }
  });

  it('runs a chosen app directly on Windows and Linux, without waiting', () => {
    assert.deepEqual(buildLaunchCommands('win32', 'C:\\a.png', 'C:\\Apps\\view.exe'), [
      { command: 'C:\\Apps\\view.exe', args: ['C:\\a.png'] },
    ]);
    assert.deepEqual(buildLaunchCommands('linux', '/a.png', '/usr/bin/gimp'), [
      { command: '/usr/bin/gimp', args: ['/a.png'] },
    ]);
  });

  it('opens with xdg-open on Linux', () => {
    assert.deepEqual(buildLaunchCommands('linux', '/a.pdf'), [
      { command: 'xdg-open', args: ['/a.pdf'], waitForExit: true },
    ]);
  });

  it('treats a blank app path as the default app', () => {
    assert.deepEqual(buildLaunchCommands('darwin', '/a.pdf', '   '), [
      { command: 'open', args: ['/a.pdf'], waitForExit: true },
    ]);
  });
});

/**
 * Runs a Windows launch command with its "open" verb swapped for a harmless
 * one that only reads the file, to prove the path reaches the shell intact.
 */
function runReading(launch: LaunchCommand, from: string, to: string) {
  const args = launch.args.map((arg) => arg.replace(from, to));
  return spawnSync(launch.command, args, {
    env: { ...process.env, ...launch.env },
    windowsVerbatimArguments: launch.verbatim ?? false,
    encoding: 'utf8',
    timeout: 30_000,
  });
}

describe('Windows launch commands on a real shell', { skip: process.platform !== 'win32' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'dcfi '));
  const file = join(dir, 'a & b (1) 100%.txt');
  writeFileSync(file, 'x');

  it('PowerShell receives the exact path', () => {
    const [powershell] = buildLaunchCommands('win32', file);
    const result = runReading(powershell, 'Invoke-Item', 'Get-Item');
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes('a & b (1) 100%.txt'), result.stdout);
  });

  it('cmd receives the exact path', () => {
    const [, cmd] = buildLaunchCommands('win32', file);
    const args = cmd.args.filter((arg) => arg !== '""');
    const result = runReading({ ...cmd, args }, 'start', 'dir /b');
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes('a & b (1) 100%.txt'), result.stdout);
  });

  it('cleans up', () => {
    rmSync(dir, { recursive: true, force: true });
  });
});
