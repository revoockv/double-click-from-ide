import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TabStates } from '../tabStates';

describe('TabStates.update', () => {
  it('reports a preview that becomes pinned as a double-click', () => {
    const states = new TabStates();
    assert.equal(states.update('a.pdf', true), 'none');
    assert.equal(states.update('a.pdf', false), 'double-click');
  });

  it('counts a double-click on a preview opened long ago', () => {
    const states = new TabStates();
    states.update('a.pdf', true);
    states.update('a.pdf', true); // e.g. activation changes while it stays a preview
    assert.equal(states.update('a.pdf', false), 'double-click');
  });

  it('ignores updates of a tab that was never a preview', () => {
    const states = new TabStates();
    assert.equal(states.update('a.pdf', false), 'none');
    assert.equal(states.update('a.pdf', false), 'none');
  });

  it('reports a pin the extension made itself as self, once', () => {
    const states = new TabStates();
    states.update('a.pdf', true);
    states.expectSelfPin('a.pdf');
    assert.equal(states.update('a.pdf', false), 'self');
    states.update('a.pdf', true);
    assert.equal(states.update('a.pdf', false), 'double-click');
  });

  it('forgets closed tabs', () => {
    const states = new TabStates();
    states.update('a.pdf', true);
    states.closed('a.pdf');
    assert.equal(states.update('a.pdf', false), 'none');
  });
});

describe('TabStates.activated', () => {
  it('is true only when the active tab of a group changes', () => {
    const states = new TabStates();
    assert.equal(states.activated(1, 'a.pdf'), true);
    assert.equal(states.activated(1, 'a.pdf'), false);
    assert.equal(states.activated(1, 'b.pdf'), true);
    assert.equal(states.activated(2, 'b.pdf'), true);
  });
});
