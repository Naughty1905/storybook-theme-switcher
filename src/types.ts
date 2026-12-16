/**
 * Storybook theme object from @storybook/theming
 */
export interface StorybookTheme {
  base: 'light' | 'dark';
  colorPrimary?: string;
  colorSecondary?: string;
  appBg?: string;
  appContentBg?: string;
  appBorderColor?: string;
  textColor?: string;
  barTextColor?: string;
  barSelectedColor?: string;
  barBg?: string;
  [key: string]: any;
}

/**
 * Single theme configuration
 */
export interface Theme {
  /** Unique theme identifier */
  id: string;
  /** Display title for the theme */
  title: string;
  /** CSS class to apply to document.documentElement */
  class: string;
  /** Theme color (used in dropdown) */
  color?: string;
  /** Storybook theme object for manager UI */
  storybookTheme: StorybookTheme;
  /** Custom icon (SVG string or React component) */
  icon?: string | React.ComponentType;
}

/**
 * Overrides for the toolbar strings. Defaults are English.
 */
export interface ThemeSwitcherLabels {
  /** Toggle button tooltip, 2 themes. Default: 'Switch theme' */
  switchTheme?: string;
  /** Dropdown button tooltip, 3+ themes. Default: 'Select theme' */
  selectTheme?: string;
  /** Toggle aria-label; `{theme}` is replaced with the next theme title. Default: 'Switch to {theme}' */
  switchToTheme?: string;
}

/**
 * Toolbar section where the theme switcher button is placed.
 * - `'left'` registers under Storybook's `TOOL` slot (default).
 * - `'right'` registers under Storybook's `TOOLEXTRA` slot.
 */
export type ToolbarPlacement = 'left' | 'right';

/**
 * Plugin configuration options
 */
export interface ThemeSwitcherOptions {
  /** Array of available themes (minimum 2) */
  themes: Theme[];
  /** Default theme ID (must match one of the themes) */
  defaultTheme?: string;
  /** Custom localStorage key for theme persistence */
  storageKey?: string;
  /** Optional overrides for the toolbar strings */
  labels?: ThemeSwitcherLabels;
  /** Toolbar section where the button is placed. Default: 'left' */
  placement?: ToolbarPlacement;
}
