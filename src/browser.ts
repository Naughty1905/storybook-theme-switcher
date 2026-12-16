import type { Theme } from './types';

export type ColorScheme = 'light' | 'dark';

const COLOR_SCHEME_QUERY = '(prefers-color-scheme: dark)';

export const readStorageItem = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const writeStorageItem = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Embedded or sandboxed previews may restrict storage access.
  }
};

export const getPrefersDark = (): boolean => {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(COLOR_SCHEME_QUERY).matches
      : false;
  } catch {
    return false;
  }
};

export const subscribeColorScheme = (onChange: () => void): (() => void) => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }

  let media: MediaQueryList;
  try {
    media = window.matchMedia(COLOR_SCHEME_QUERY);
  } catch {
    return () => {};
  }

  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }

  if (typeof media.addListener === 'function') {
    media.addListener(onChange);
    return () => media.removeListener(onChange);
  }

  return () => {};
};

export const getThemeColorScheme = (theme: Theme | null, fallbackClass?: string): ColorScheme => {
  if (theme?.storybookTheme?.base === 'dark') {
    return 'dark';
  }
  if (theme?.storybookTheme?.base === 'light') {
    return 'light';
  }
  return fallbackClass?.includes('dark') ? 'dark' : 'light';
};

export const applyDocumentTheme = (doc: Document, themeClass: string, colorScheme: ColorScheme): void => {
  doc.documentElement.setAttribute('data-theme', themeClass);
  doc.documentElement.style.colorScheme = colorScheme;
};
