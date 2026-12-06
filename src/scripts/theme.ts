/**
 * Theme rules. Pure functions + a tiny DOM helper.
 *
 * The user picks a preference: 'light' | 'dark' | 'system' (default 'dark').
 * It is stored in localStorage under THEME_KEY and resolved to a concrete theme,
 * which is written to <html data-theme>. CSS only ever reads data-theme ('light' | 'dark').
 *
 * BaseLayout has an inline copy of resolve + apply that runs before first paint
 * (it cannot import modules). Keep the two in sync.
 */

export type ThemePref = 'light' | 'dark' | 'system';
export type Theme = 'light' | 'dark';

export const THEME_KEY = 'isocloud:theme';
export const DEFAULT_PREF: ThemePref = 'dark';
/** Browser UI colour (<meta name="theme-color">) per theme = the page background token. */
export const THEME_COLOR: Record<Theme, string> = { light: '#f5f0e6', dark: '#0a0d14' };

export function parsePref(value: unknown): ThemePref {
  return value === 'light' || value === 'dark' || value === 'system' ? value : DEFAULT_PREF;
}

export function resolveTheme(pref: ThemePref, systemPrefersLight: boolean): Theme {
  if (pref === 'system') return systemPrefersLight ? 'light' : 'dark';
  return pref;
}

/** Write the resolved theme to the document. */
export function applyTheme(pref: ThemePref, systemPrefersLight: boolean, doc: Document = document): Theme {
  const theme = resolveTheme(pref, systemPrefersLight);
  const root = doc.documentElement;
  root.dataset.theme = theme;
  root.dataset.themePref = pref;
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
  return theme;
}

export function readPref(): ThemePref {
  try {
    return parsePref(localStorage.getItem(THEME_KEY));
  } catch {
    return DEFAULT_PREF;
  }
}

export function savePref(pref: ThemePref): void {
  try {
    localStorage.setItem(THEME_KEY, pref);
  } catch {
    /* private mode / blocked storage: the choice just won't persist */
  }
}
