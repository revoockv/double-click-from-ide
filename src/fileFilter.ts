/** Lower-case extension with the leading dot (".png"), or "" when the file has none. */
export function extensionOf(filePath: string): string {
  const name = filePath.split(/[\\/]/).pop() ?? '';
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot).toLowerCase() : '';
}

/** Accepts "png", ".png", " .PNG " and returns ".png". */
export function normalizeExtension(extension: string): string {
  const trimmed = extension.trim().toLowerCase();
  if (!trimmed) {
    return '';
  }
  return trimmed.startsWith('.') ? trimmed : `.${trimmed}`;
}

/**
 * Whether a double-click on `filePath` should open it externally.
 * An empty `included` list means every extension is included;
 * `excluded` always wins.
 */
export function shouldOpenExternally(
  filePath: string,
  included: readonly string[],
  excluded: readonly string[],
): boolean {
  const extension = extensionOf(filePath);
  if (excluded.map(normalizeExtension).includes(extension)) {
    return false;
  }
  const includeList = included.map(normalizeExtension).filter(Boolean);
  return includeList.length === 0 || includeList.includes(extension);
}
