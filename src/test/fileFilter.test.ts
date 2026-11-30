import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { extensionOf, normalizeExtension, shouldOpenExternally } from '../fileFilter';

describe('extensionOf', () => {
  it('returns the lower-case extension with a dot', () => {
    assert.equal(extensionOf('/docs/Report.PDF'), '.pdf');
    assert.equal(extensionOf('C:\\docs\\a.tar.gz'), '.gz');
  });

  it('returns "" for files without one, including dotfiles', () => {
    assert.equal(extensionOf('/docs/Makefile'), '');
    assert.equal(extensionOf('/home/.bashrc'), '');
    assert.equal(extensionOf('/my.dir/file'), '');
  });
});

describe('normalizeExtension', () => {
  it('adds the dot and lower-cases', () => {
    assert.equal(normalizeExtension(' PNG '), '.png');
    assert.equal(normalizeExtension('.Pdf'), '.pdf');
    assert.equal(normalizeExtension(''), '');
  });
});

describe('shouldOpenExternally', () => {
  it('opens every file when no lists are set', () => {
    assert.equal(shouldOpenExternally('/a.pdf', [], []), true);
    assert.equal(shouldOpenExternally('/Makefile', [], []), true);
  });

  it('opens only included extensions when the list is set', () => {
    assert.equal(shouldOpenExternally('/a.pdf', ['pdf'], []), true);
    assert.equal(shouldOpenExternally('/a.ts', ['pdf'], []), false);
  });

  it('lets excluded extensions win', () => {
    assert.equal(shouldOpenExternally('/a.pdf', ['.pdf'], ['PDF']), false);
    assert.equal(shouldOpenExternally('/a.ts', [], ['.ts']), false);
  });
});
