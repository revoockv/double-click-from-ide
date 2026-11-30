/**
 * Detects a double-click in the sidebar file tree from editor tab events.
 *
 * VS Code has no file tree double-click event, but it reacts to the clicks
 * in a fixed way: the first click opens the file in a *preview* tab, the
 * second click pins that tab. A preview tab that becomes pinned within
 * `thresholdMs` of being opened is therefore a double-click.
 *
 * Pure: time comes from the injected clock, so it is unit-tested directly.
 */
export class DoubleClickDetector {
  private readonly previewOpenedAt = new Map<string, number>();

  constructor(
    private readonly thresholdMs: () => number,
    private readonly now: () => number = Date.now,
  ) {}

  /** A tab for `key` was opened as a preview (first click). */
  previewOpened(key: string): void {
    this.previewOpenedAt.set(key, this.now());
  }

  /** The tab for `key` stopped being a preview. Returns true for a double-click. */
  pinned(key: string): boolean {
    const openedAt = this.previewOpenedAt.get(key);
    this.previewOpenedAt.delete(key);
    return openedAt !== undefined && this.now() - openedAt <= this.thresholdMs();
  }

  /**
   * The double-click window for `key` is over. Returns true when the preview
   * is still waiting for a second click, i.e. it was a single click.
   */
  expired(key: string): boolean {
    const waiting = this.previewOpenedAt.has(key);
    this.previewOpenedAt.delete(key);
    return waiting;
  }

  /** The tab for `key` was closed. */
  closed(key: string): void {
    this.previewOpenedAt.delete(key);
  }
}
