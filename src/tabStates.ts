/**
 * Remembers what the extension knows about editor tabs, to tell an
 * Explorer-tree double-click from everything else.
 *
 * A double-click in the sidebar file tree reaches VS Code as "open this
 * file pinned". So a tab that goes from preview to pinned, when neither
 * an edit nor the extension itself pinned it, was double-clicked.
 *
 * Pure: unit-tested without VS Code.
 */
export type PinCause = 'double-click' | 'self' | 'none';

export class TabStates {
  private readonly previews = new Set<string>();
  private readonly selfPins = new Set<string>();
  private readonly activeByGroup = new Map<number, string>();

  /**
   * Records the tab's preview state and says whether this update pinned a
   * preview, and who did it.
   */
  update(key: string, isPreview: boolean): PinCause {
    if (isPreview) {
      this.previews.add(key);
      return 'none';
    }
    if (!this.previews.delete(key)) {
      return 'none';
    }
    return this.selfPins.delete(key) ? 'self' : 'double-click';
  }

  /** The extension is about to pin `key` itself; that pin is not a double-click. */
  expectSelfPin(key: string): void {
    this.selfPins.add(key);
  }

  /**
   * Records the active tab of a group. Returns true when `key` just became
   * active there (it was not the active tab before).
   */
  activated(group: number, key: string): boolean {
    const previous = this.activeByGroup.get(group);
    this.activeByGroup.set(group, key);
    return previous !== key;
  }

  closed(key: string): void {
    this.previews.delete(key);
    this.selfPins.delete(key);
  }
}
