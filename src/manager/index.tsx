import React, { useState, useEffect, useCallback, useRef } from 'react';
import { addons, types, useStorybookApi } from 'storybook/manager-api';
import { getThemeColorScheme, subscribeColorScheme, writeStorageItem } from '../browser';
import { ADDON_ID, TOOL_ID, DEFAULT_STORAGE_KEY } from '../constants';
import { getWindowOptions } from '../options';
import { resolveLabels } from '../labels';
import type { Theme } from '../types';
import { ThemeSwitcher } from './ThemeSwitcher';
import { getInitialTheme, applyManagerTheme, applyPreviewTheme, observePreviewIframe } from './utils';

const EMPTY_THEMES: Theme[] = [];

const ThemeSwitcherTool = () => {
  const api = useStorybookApi();
  const options = getWindowOptions();
  const themes = options?.themes ?? EMPTY_THEMES;
  const storageKey = options?.storageKey || DEFAULT_STORAGE_KEY;
  const defaultTheme = options?.defaultTheme;

  const [currentTheme, setCurrentTheme] = useState<Theme | null>(() =>
    themes.length >= 2 ? getInitialTheme(themes, storageKey, defaultTheme) : null
  );
  const currentThemeIdRef = useRef<string | null>(currentTheme?.id ?? null);
  currentThemeIdRef.current = currentTheme?.id ?? null;

  const syncTheme = useCallback(
    (theme: Theme, persist: boolean) => {
      if (persist) {
        writeStorageItem(storageKey, theme.id);
      }
      const colorScheme = getThemeColorScheme(theme);
      applyManagerTheme(theme);
      try {
        // addons.setConfig alone stopped re-theming the whole manager UI at
        // runtime in newer Storybook (10.4+); api.setOptions is the public way
        api.setOptions({ theme: theme.storybookTheme });
      } catch {
        // older managers may not support setOptions at this point
      }
      applyPreviewTheme(theme.class, storageKey, { persist, colorScheme });
      currentThemeIdRef.current = theme.id;
      setCurrentTheme(theme);
    },
    [api, storageKey]
  );

  const handleThemeChange = useCallback(
    (theme: Theme) => {
      syncTheme(theme, true);
    },
    [syncTheme]
  );

  useEffect(() => {
    if (themes.length < 2) {
      return;
    }

    const resync = () => {
      const nextTheme = getInitialTheme(themes, storageKey, defaultTheme);
      if (nextTheme.id !== currentThemeIdRef.current) {
        syncTheme(nextTheme, false);
      }
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key !== storageKey && e.key !== `${storageKey}-class` && e.key !== null) {
        return;
      }
      resync();
    };

    resync();
    window.addEventListener('storage', handleStorageChange);
    const unsubscribeColorScheme = subscribeColorScheme(resync);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      unsubscribeColorScheme();
    };
  }, [themes, storageKey, defaultTheme, syncTheme]);

  if (themes.length < 2 || !currentTheme) {
    return null;
  }

  return (
    <ThemeSwitcher
      themes={themes}
      currentTheme={currentTheme}
      onThemeChange={handleThemeChange}
      labels={options?.labels}
    />
  );
};

const options = getWindowOptions();
if (options && options.themes && options.themes.length >= 2) {
  const storageKey = options.storageKey || DEFAULT_STORAGE_KEY;
  const initialTheme = getInitialTheme(options.themes, storageKey, options.defaultTheme);

  applyManagerTheme(initialTheme);
  // The preview is applied by observePreviewIframe, which waits for the iframe
  // to exist and re-applies on every load instead of guessing a delay.
  observePreviewIframe(storageKey, options.themes, options.defaultTheme);
}

addons.register(ADDON_ID, () => {
  const managerOptions = getWindowOptions();
  addons.add(TOOL_ID, {
    type: managerOptions?.placement === 'right' ? types.TOOLEXTRA : types.TOOL,
    title: resolveLabels(managerOptions?.labels).switchTheme,
    match: () => true,
    render: () => <ThemeSwitcherTool />
  });
});
