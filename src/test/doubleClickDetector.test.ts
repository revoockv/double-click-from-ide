import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DoubleClickDetector } from '../doubleClickDetector';

function detectorAt(threshold = 500) {
  let time = 0;
  const detector = new DoubleClickDetector(() => threshold, () => time);
  return { detector, advance: (ms: number) => (time += ms) };
}

describe('DoubleClickDetector', () => {
  it('reports a preview pinned within the threshold as a double-click', () => {
    const { detector, advance } = detectorAt();
    detector.previewOpened('a.pdf');
    advance(200);
    assert.equal(detector.pinned('a.pdf'), true);
  });

  it('ignores a preview pinned after the threshold', () => {
    const { detector, advance } = detectorAt();
    detector.previewOpened('a.pdf');
    advance(800);
    assert.equal(detector.pinned('a.pdf'), false);
  });

  it('ignores a tab that was never a preview', () => {
    const { detector } = detectorAt();
    assert.equal(detector.pinned('a.pdf'), false);
  });

  it('reports one pin only once', () => {
    const { detector } = detectorAt();
    detector.previewOpened('a.pdf');
    assert.equal(detector.pinned('a.pdf'), true);
    assert.equal(detector.pinned('a.pdf'), false);
  });

  it('forgets a closed preview', () => {
    const { detector } = detectorAt();
    detector.previewOpened('a.pdf');
    detector.closed('a.pdf');
    assert.equal(detector.pinned('a.pdf'), false);
  });
});

describe('DoubleClickDetector.expired', () => {
  it('reports a preview with no second click as a single click', () => {
    const { detector, advance } = detectorAt();
    detector.previewOpened('a.pdf');
    advance(550);
    assert.equal(detector.expired('a.pdf'), true);
  });

  it('is false after a double-click, so the tab is not kept', () => {
    const { detector } = detectorAt();
    detector.previewOpened('a.pdf');
    assert.equal(detector.pinned('a.pdf'), true);
    assert.equal(detector.expired('a.pdf'), false);
  });

  it('is false after the preview was closed or replaced', () => {
    const { detector } = detectorAt();
    detector.previewOpened('a.pdf');
    detector.closed('a.pdf');
    assert.equal(detector.expired('a.pdf'), false);
  });

  it('stops a later pin from counting as a double-click', () => {
    const { detector } = detectorAt();
    detector.previewOpened('a.pdf');
    detector.expired('a.pdf');
    assert.equal(detector.pinned('a.pdf'), false);
  });
});
