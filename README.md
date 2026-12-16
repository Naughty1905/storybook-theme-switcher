# sb-theme-switcher

A Storybook addon for switching themes. One config in `main.js` — the toolbar button, manager UI, preview iframe and docs pages all switch together.

![Storybook 8–11](https://img.shields.io/badge/Storybook-8.x%20--%2011.x-ff4785?logo=storybook)
![npm version](https://img.shields.io/npm/v/sb-theme-switcher.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

**[▶ Live demo](https://naughty1905.github.io/sb-theme-switcher/)**

![Theme switching demo: manager UI and preview switch together](https://raw.githubusercontent.com/Naughty1905/sb-theme-switcher/master/docs/demo-story.gif)

## Features

- **One config, everything in sync** — manager UI, preview iframe and docs pages switch together; no decorators
- **Smart toolbar UI** — toggle button for 2 themes, dropdown with color indicators for 3+
- **System theme aware** — follows OS `prefers-color-scheme` changes live until the user picks a theme manually, and sets native `color-scheme` on `<html>`
- **Persistent** — saves manual choices to localStorage, restores them on load (including direct `iframe.html` opens), syncs across tabs
- **Docs support** — drop-in `DocsContainer` that re-themes documentation pages reactively
- **TypeScript** — full type definitions included

## Installation

```bash
npm install --save-dev sb-theme-switcher
# or
yarn add --dev sb-theme-switcher
```

## Quick start

### 1. Create Storybook themes

`.storybook/themes.ts` — regular [Storybook theme objects](https://storybook.js.org/docs/configure/user-interface/theming), they define the colors of the Storybook UI itself:

```typescript
import { create } from 'storybook/theming'; // Storybook 8: '@storybook/theming'

export const lightTheme = create({
  base: 'light',
  brandTitle: 'My App',
  appBg: '#FFFFFF',
  barBg: '#EDEEEF'
  // ...any other theme options
});

export const darkTheme = create({
  base: 'dark',
  brandTitle: 'My App',
  appBg: '#455161',
  barBg: '#455161'
});
```

### 2. Register the addon with your themes

`.storybook/main.ts`:

```typescript
import { lightTheme, darkTheme } from './themes';

export default {
  addons: [
    {
      name: 'sb-theme-switcher',
      options: {
        themes: [
          { id: 'light', title: 'Light', class: 'light-theme', storybookTheme: lightTheme },
          { id: 'dark', title: 'Dark', class: 'dark-theme', storybookTheme: darkTheme }
        ],
        defaultTheme: 'light',
        storageKey: 'my-app-theme'
      }
    }
  ]
};
```

That's all the addon needs: the options are delivered to both the manager window and the preview iframe automatically.

**CSF Next** (`definePreview`, the default in Storybook 11): Storybook no longer loads addon preview entries from `main.ts`, so add the addon to `.storybook/preview.ts` as well (`npx storybook add sb-theme-switcher` writes this for you):

```typescript
import { definePreview } from '@storybook/react-vite';
import * as themeSwitcher from 'sb-theme-switcher/preview';

export default definePreview({
  addons: [themeSwitcher]
});
```

Without it the toolbar still switches themes, but a standalone `iframe.html` does not restore the saved theme.

### 3. Style your components per theme

The active theme's `class` is set as a `data-theme` attribute on `<html>` of the preview iframe:

```css
[data-theme='light-theme'] {
  --background: #ffffff;
  --text-color: #000000;
}

[data-theme='dark-theme'] {
  --background: #1a1a1a;
  --text-color: #ffffff;
}
```

### 4. Docs pages (optional)

`.storybook/preview.tsx`:

```typescript
import type { Preview } from '@storybook/react';
import { DocsContainer } from 'sb-theme-switcher/docs';

const preview: Preview = {
  parameters: {
    docs: {
      container: DocsContainer // themes are picked up from the addon options
    }
  }
};

export default preview;
```

Requires `@storybook/addon-docs` (you already have it if you use docs).

Already have a custom docs container (global styles, fonts)? `docs.container` accepts only one component, so render the addon's `DocsContainer` inside yours instead of the one from `@storybook/addon-docs/blocks` — it forwards all props and injects the current theme:

```tsx
import { DocsContainer } from 'sb-theme-switcher/docs';

export const ThemedDocsContainer = ({ children, ...props }) => (
  <DocsContainer {...props}>
    <GlobalStyles />
    {children}
  </DocsContainer>
);
```

![Docs pages switching themes](https://raw.githubusercontent.com/Naughty1905/sb-theme-switcher/master/docs/demo-docs.gif)

## Migrating to 1.0.0

```diff
- import { DocsContainer } from 'sb-theme-switcher';
+ import { DocsContainer } from 'sb-theme-switcher/docs';
```

- `withTheme`, `PARAM_KEY` and the `ThemeState` type were removed. `withTheme` was a no-op decorator — delete it from `decorators`.
- `options.icons` was removed; set `icon` on the individual theme instead.
- Toolbar strings are now English by default. To keep other wording, pass `labels` (see below).

## Options

```typescript
interface ThemeSwitcherOptions {
  themes: Theme[];        // at least 2
  defaultTheme?: string;  // theme id used before the user picks one (omit to follow OS prefers-color-scheme)
  storageKey?: string;    // localStorage key (default: 'sb-theme-switcher')
  placement?: 'left' | 'right'; // toolbar section: 'left' (TOOL, default) or 'right' (TOOLEXTRA)
  labels?: {              // toolbar strings, English by default
    switchTheme?: string;   // toggle tooltip, default 'Switch theme'
    selectTheme?: string;   // dropdown tooltip, default 'Select theme'
    switchToTheme?: string; // toggle aria-label, default 'Switch to {theme}'
  };
}

interface Theme {
  id: string;             // unique id, stored in localStorage
  title: string;          // label in the dropdown
  class: string;          // value of the data-theme attribute
  storybookTheme: object; // theme object from create() ('storybook/theming')
  color?: string;         // color indicator in the dropdown (3+ themes)
  icon?: string;          // custom SVG string for the toolbar button
}
```

With 2 themes you get a toggle button (sun/moon by default), with 3+ — a dropdown.

## `useTheme()` hook

Reads the current theme class inside the preview (reactive via `MutationObserver`):

```typescript
import { useTheme } from 'sb-theme-switcher';

function MyComponent() {
  const theme = useTheme(); // e.g. 'dark-theme'
  return <div>Current theme: {theme}</div>;
}
```

## How it works

- A preset injects the serialized options into the HTML head of **both** the manager window and the preview iframe (`window.__SB_THEME_SWITCHER_OPTIONS__`), so no manual scripts are needed.
- Switching a theme: applies the `storybookTheme` to the manager UI, sets `data-theme` and `color-scheme` on both documents, and stores `<storageKey>` (theme id) + `<storageKey>-class` (css class) in localStorage.
- On load — including standalone `iframe.html` — the saved theme is restored; if nothing is saved, `defaultTheme` and then the system `prefers-color-scheme` are used. When neither a saved choice nor `defaultTheme` locks the theme, OS color-scheme changes update manager, preview and docs live without writing to localStorage.
- Cross-tab sync via `storage` events (including clearing storage), same-tab manager→preview sync via `postMessage`.

### React component icons

Options from `main.js` are serialized to JSON, so `icon` there must be an SVG string. If you need a React component as an icon, define the options manually in `.storybook/manager-head.html` instead:

```html
<script>
  window.__SB_THEME_SWITCHER_OPTIONS__ = { themes: [/* ... */] };
</script>
```

## Troubleshooting

- **Components don't change** — check you have CSS rules for `[data-theme='<class>']` and the `class` values in options match them.
- **No toolbar button** — the addon needs at least 2 themes in options.
- **Docs pages don't change** — set `docs.container: DocsContainer` in `preview.tsx` and make sure `@storybook/addon-docs` is installed.

## Compatibility

| Storybook | Status | Notes |
| --------- | ------ | ----- |
| 11.x | ✅ tested on 11.0.0-alpha.6 | with CSF Next, register the preview entry in `definePreview` (see [Quick start](#2-register-the-addon-with-your-themes)) |
| 10.x | ✅ tested on 10.1 and 10.4 | |
| 9.x | ✅ tested on 9.1 | |
| 8.x | ✅ tested on 8.6 | the addon automatically uses a dedicated manager bundle — SB 8 only aliases `storybook/internal/manager-api` |
| 7.x | ❌ not supported | SB 7 lacks the `storybook/*` module aliases the addon relies on |

- **React** 16.8+ – 19.x
- Docs container requires `@storybook/addon-docs`

## Examples

Runnable examples for each supported major live in [`examples/`](./examples):

- [`examples/storybook-11`](./examples/storybook-11) — 3 themes (dropdown UI), CSF Next
- [`examples/storybook-10`](./examples/storybook-10) — 3 themes (dropdown UI)
- [`examples/storybook-9`](./examples/storybook-9) — 2 themes (toggle UI)
- [`examples/storybook-8`](./examples/storybook-8) — 2 themes (toggle UI)

## License

MIT
