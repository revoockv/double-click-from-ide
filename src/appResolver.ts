import { extensionOf, normalizeExtension } from './fileFilter';

/**
 * Chooses the app for a file: the app set for its extension, else the
 * global app path, else undefined (the system default app for the extension).
 */
export function resolveAppPath(
  filePath: string,
  appPath: string,
  appsByExtension: Readonly<Record<string, string>>,
): string | undefined {
  const extension = extensionOf(filePath);
  if (extension) {
    for (const [key, app] of Object.entries(appsByExtension)) {
      if (normalizeExtension(key) === extension && app.trim()) {
        return app.trim();
      }
    }
  }
  return appPath.trim() || undefined;
}
