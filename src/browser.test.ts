import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyDocumentTheme,
  getPrefersDark,
  getThemeColorScheme,
  readStorageItem,
  subscribeColorScheme,
  writeStorageItem
} from './browser';
import type { Theme } from './types';

const originalWindow = globalThis.window;
const originalLocalStorage = globalThis.localStorage;

afterEach(() => {
  Object.defineProperty(globalThis, 'window', { value: originalWindow, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'localStorage', {
    value: originalLocalStorage,
    configurable: true,
    writable: true
  });
});

describe('storage helpers', () => {
  it('reads and writes values when localStorage is available', () => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        }
      }
    });

    expect(readStorageItem('theme')).toBeNull();
    writeStorageItem('theme', 'dark');
    expect(readStorageItem('theme')).toBe('dark');
  });

  it('swallows storage errors in restricted environments', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => {
          throw new Error('SecurityError');
        },
        setItem: () => {
          throw new Error('SecurityError');
        }
      }
    });

    expect(readStorageItem('theme')).toBeNull();
    expect(() => writeStorageItem('theme', 'dark')).not.toThrow();
  });
});

describe('color-scheme helpers', () => {
  it('reads prefers-color-scheme safely', () => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { matchMedia: () => ({ matches: true }) }
    });
    expect(getPrefersDark()).toBe(true);

    Object.defineProperty(globalThis, 'window', { configurable: true, value: undefined });
    expect(getPrefersDark()).toBe(false);
  });

  it('subscribes and unsubscribes via addEventListener', () => {
    const listeners = new Set<() => void>();
    const onChange = vi.fn();

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        matchMedia: () => ({
          matches: false,
          addEventListener: (_event: string, fn: () => void) => listeners.add(fn),
          removeEventListener: (_event: string, fn: () => void) => listeners.delete(fn)
        })
      }
    });

    const unsubscribe = subscribeColorScheme(onChange);
    listeners.forEach(fn => fn());
    expect(onChange).toHaveBeenCalledTimes(1);

    unsubscribe();
    expect(listeners.size).toBe(0);
  });

  it('falls back to legacy addListener / removeListener', () => {
    const listeners = new Set<() => void>();
    const onChange = vi.fn();

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        matchMedia: () => ({
          matches: false,
          addListener: (fn: () => void) => listeners.add(fn),
          removeListener: (fn: () => void) => listeners.delete(fn)
        })
      }
    });

    const unsubscribe = subscribeColorScheme(onChange);
    listeners.forEach(fn => fn());
    expect(onChange).toHaveBeenCalledTimes(1);

    unsubscribe();
    expect(listeners.size).toBe(0);
  });

  it('derives color-scheme from theme base or fallback class', () => {
    const darkTheme: Theme = { id: 'd', title: 'Dark', class: 'midnight', storybookTheme: { base: 'dark' } };
    const lightTheme: Theme = { id: 'l', title: 'Light', class: 'day', storybookTheme: { base: 'light' } };

    expect(getThemeColorScheme(darkTheme)).toBe('dark');
    expect(getThemeColorScheme(lightTheme)).toBe('light');
    expect(getThemeColorScheme(null, 'dark-theme')).toBe('dark');
    expect(getThemeColorScheme(null, 'light-theme')).toBe('light');
  });

  it('sets both data-theme and style.colorScheme on documentElement', () => {
    const attrs = new Map<string, string>();
    const style = { colorScheme: '' };
    const doc = {
      documentElement: {
        setAttribute: (name: string, value: string) => attrs.set(name, value),
        style
      }
    } as unknown as Document;

    applyDocumentTheme(doc, 'dark-theme', 'dark');
    expect(attrs.get('data-theme')).toBe('dark-theme');
    expect(style.colorScheme).toBe('dark');
  });
});
