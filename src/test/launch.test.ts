import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildLaunchCommand, WINDOWS_FILE_ENV } from '../launch';

describe('buildLaunchCommand', () => {
  it('opens with the macOS default app for the extension', () => {
    assert.deepEqual(buildLaunchCommand('darwin', '/docs/a.pdf'), {
      command: 'open',
      args: ['/docs/a.pdf'],
    });
  });

  it('opens with a chosen macOS app', () => {
    assert.deepEqual(buildLaunchCommand('darwin', '/docs/a.pdf', '/Applications/Preview.app'), {
      command: 'open',
      args: ['-a', '/Applications/Preview.app', '/docs/a.pdf'],
    });
  });

  it('opens with the Windows associated app through ShellExecute, path passed by env', () => {
    const launch = buildLaunchCommand('win32', 'C:\\docs\\a & b.pdf');
    assert.equal(launch.command, 'powershell.exe');
    assert.ok(launch.args.at(-1)?.includes('Invoke-Item -LiteralPath'));
    assert.ok(!launch.args.join(' ').includes('a & b'), 'path must not be in the command line');
    assert.deepEqual(launch.env, { [WINDOWS_FILE_ENV]: 'C:\\docs\\a & b.pdf' });
  });

  it('never uses explorer.exe on Windows', () => {
    assert.notEqual(buildLaunchCommand('win32', 'C:\\a.pdf').command, 'explorer.exe');
  });

  it('runs a chosen app directly on Windows and Linux', () => {
    assert.deepEqual(buildLaunchCommand('win32', 'C:\\a.png', 'C:\\Apps\\view.exe'), {
      command: 'C:\\Apps\\view.exe',
      args: ['C:\\a.png'],
    });
    assert.deepEqual(buildLaunchCommand('linux', '/a.png', '/usr/bin/gimp'), {
      command: '/usr/bin/gimp',
      args: ['/a.png'],
    });
  });

  it('opens with xdg-open on Linux', () => {
    assert.deepEqual(buildLaunchCommand('linux', '/a.pdf'), { command: 'xdg-open', args: ['/a.pdf'] });
  });

  it('treats a blank app path as the default app', () => {
    assert.deepEqual(buildLaunchCommand('darwin', '/a.pdf', '   '), { command: 'open', args: ['/a.pdf'] });
  });
});
