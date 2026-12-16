import {
  applyDocumentTheme,
  getPrefersDark,
  getThemeColorScheme,
  readStorageItem,
  subscribeColorScheme,
  type ColorScheme
} from '../browser';
import { getStorageKey, getWindowOptions } from '../options';
import { resolveTheme, isThemeClassAllowed } from '../resolveTheme';

/**
 * Resolve the theme class and native color-scheme to apply on load and when
 * storage or OS color-scheme preferences change.
 *
 * When the addon options never reached the iframe (themes are empty) there is
 * nothing to validate against, so a saved class is trusted as-is.
 */
const resolvePreviewTheme = (): { themeClass: string; colorScheme: ColorScheme } => {
  const storageKey = getStorageKey();
  const options = getWindowOptions();
  const themes = options?.themes || [];

  const savedClass = readStorageItem(`${storageKey}-class`);
  const savedId = readStorageItem(storageKey);
  const prefersDark = getPrefersDark();

  const theme = resolveTheme({
    savedId,
    savedClass,
    themes,
    defaultThemeId: options?.defaultTheme,
    prefersDark
  });

  if (theme) {
    return { themeClass: theme.class, colorScheme: getThemeColorScheme(theme) };
  }

  const themeClass = savedClass || (prefersDark ? 'dark-theme' : 'light-theme');
  return { themeClass, colorScheme: getThemeColorScheme(null, themeClass) };
};

const syncPreviewTheme = () => {
  const { themeClass, colorScheme } = resolvePreviewTheme();
  applyDocumentTheme(document, themeClass, colorScheme);
};

const observeThemeChanges = () => {
  const storageKey = getStorageKey();

  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key !== storageKey && e.key !== `${storageKey}-class` && e.key !== null) {
      return;
    }
    syncPreviewTheme();
  });

  window.addEventListener('message', (event: MessageEvent) => {
    if (event.data?.type === 'sb-theme-switcher:theme-change') {
      const themeClass = event.data.themeClass;
      const themes = getWindowOptions()?.themes || [];
      if (typeof themeClass === 'string' && themeClass && isThemeClassAllowed(themeClass, themes)) {
        const matched = themes.find(t => t.class === themeClass) ?? null;
        const messageScheme = event.data.colorScheme;
        const colorScheme: ColorScheme =
          messageScheme === 'light' || messageScheme === 'dark'
            ? messageScheme
            : getThemeColorScheme(matched, themeClass);
        applyDocumentTheme(document, themeClass, colorScheme);
      }
    }
  });

  subscribeColorScheme(syncPreviewTheme);
};

if (typeof window !== 'undefined') {
  syncPreviewTheme();
  observeThemeChanges();
}
