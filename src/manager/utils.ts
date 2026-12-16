import { addons } from 'storybook/manager-api';
import {
  applyDocumentTheme,
  getPrefersDark,
  getThemeColorScheme,
  readStorageItem,
  writeStorageItem,
  type ColorScheme
} from '../browser';
import { resolveTheme } from '../resolveTheme';
import type { Theme } from '../types';

export interface ApplyPreviewThemeOptions {
  /** Whether to persist the resolved theme class in localStorage. Default: true */
  persist?: boolean;
  /** Native color-scheme value to set on the preview documentElement */
  colorScheme?: ColorScheme;
}

export const applyManagerTheme = (theme: Theme): void => {
  addons.setConfig({
    theme: theme.storybookTheme as any
  });

  const colorScheme = getThemeColorScheme(theme);
  const isDark = colorScheme === 'dark';
  document.body.classList.toggle('dark', isDark);
  document.documentElement.classList.toggle('dark', isDark);
  applyDocumentTheme(document, theme.class, colorScheme);
};

export const applyPreviewTheme = (
  themeClass: string,
  storageKey: string,
  options: ApplyPreviewThemeOptions = {}
): void => {
  const { persist = true, colorScheme = getThemeColorScheme(null, themeClass) } = options;

  if (persist) {
    writeStorageItem(`${storageKey}-class`, themeClass);
  }

  const previewIframe = document.getElementById('storybook-preview-iframe') as HTMLIFrameElement | null;
  if (previewIframe?.contentWindow) {
    const previewDoc = previewIframe.contentDocument || previewIframe.contentWindow.document;
    if (previewDoc?.documentElement) {
      applyDocumentTheme(previewDoc, themeClass, colorScheme);
    }

    previewIframe.contentWindow.postMessage(
      {
        type: 'sb-theme-switcher:theme-change',
        themeClass,
        colorScheme
      },
      '*'
    );
  }
};

export const getInitialTheme = (themes: Theme[], storageKey: string, defaultThemeId?: string): Theme => {
  const theme = resolveTheme({
    savedId: readStorageItem(storageKey),
    savedClass: readStorageItem(`${storageKey}-class`),
    themes,
    defaultThemeId,
    prefersDark: getPrefersDark()
  });

  // Callers only invoke this with a non-empty themes array.
  return theme ?? themes[0];
};

export const observePreviewIframe = (storageKey: string, themes: Theme[], defaultThemeId?: string): void => {
  let lastIframe: HTMLIFrameElement | null = null;

  const applyThemeToIframe = (iframe: HTMLIFrameElement) => {
    // Resolved inside checkTheme (not once per iframe) so a later 'load' event
    // on the same long-lived iframe re-reads localStorage instead of replaying
    // whatever theme was current when the listener was first attached.
    const checkTheme = () => {
      const theme = resolveTheme({
        savedId: readStorageItem(storageKey),
        savedClass: readStorageItem(`${storageKey}-class`),
        themes,
        defaultThemeId,
        prefersDark: getPrefersDark()
      });
      if (!theme) return;

      const previewDoc = iframe.contentDocument || iframe.contentWindow?.document;
      if (previewDoc?.documentElement) {
        const currentTheme = previewDoc.documentElement.getAttribute('data-theme');
        const colorScheme = getThemeColorScheme(theme);
        if (currentTheme !== theme.class || previewDoc.documentElement.style.colorScheme !== colorScheme) {
          applyPreviewTheme(theme.class, storageKey, { persist: false, colorScheme });
        }
      }
    };

    checkTheme();
    iframe.addEventListener('load', checkTheme);
  };

  const observer = new MutationObserver(() => {
    const iframe = document.getElementById('storybook-preview-iframe') as HTMLIFrameElement | null;
    if (iframe && iframe !== lastIframe) {
      lastIframe = iframe;
      applyThemeToIframe(iframe);
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });

  const initialIframe = document.getElementById('storybook-preview-iframe') as HTMLIFrameElement | null;
  if (initialIframe) {
    lastIframe = initialIframe;
    applyThemeToIframe(initialIframe);
  }
};
