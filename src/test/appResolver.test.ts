import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveAppPath } from '../appResolver';

describe('resolveAppPath', () => {
  it('uses the system default app when nothing is set', () => {
    assert.equal(resolveAppPath('/a.pdf', '', {}), undefined);
  });

  it('uses the global app path', () => {
    assert.equal(resolveAppPath('/a.pdf', '/Applications/Preview.app', {}), '/Applications/Preview.app');
  });

  it('prefers the app set for the extension, matching any spelling', () => {
    const apps = { PSD: '/Applications/Photoshop.app' };
    assert.equal(resolveAppPath('/art/a.psd', '/Applications/Preview.app', apps), '/Applications/Photoshop.app');
    assert.equal(resolveAppPath('/art/a.png', '/Applications/Preview.app', apps), '/Applications/Preview.app');
  });

  it('skips blank per-extension entries', () => {
    assert.equal(resolveAppPath('/a.pdf', ' ', { '.pdf': '  ' }), undefined);
  });
});
