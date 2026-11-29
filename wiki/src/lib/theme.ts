export const THEME_STORAGE_KEY = 'kb-wiki-theme';

export type Theme = 'light' | 'dark';

export const THEME_COLORS: Record<Theme, string> = {
  light: '#F5F7FA',
  dark: '#07080B',
};

/** Stored choice wins. Anything else follows the system preference. */
export function resolveTheme(stored: string | null, prefersDark: boolean): Theme {
  if (stored === 'light' || stored === 'dark') return stored;
  return prefersDark ? 'dark' : 'light';
}

export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  const color = THEME_COLORS[theme];
  for (const meta of root.ownerDocument.querySelectorAll('meta[name="theme-color"]')) {
    meta.setAttribute('content', color);
  }
}

/**
 * Blocking head script. It repeats `resolveTheme` because the bundle is deferred
 * and would paint the wrong theme first. Keep the two in agreement; the test does.
 */
export function themeBootScript(): string {
  return `(() => {
  const key = ${JSON.stringify(THEME_STORAGE_KEY)};
  const root = document.documentElement;
  const media = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : { matches: false, addEventListener() {} };
  const read = () => {
    try { return localStorage.getItem(key); }
    catch { return null; }
  };
  const resolve = (stored, prefersDark) =>
    stored === 'light' || stored === 'dark' ? stored : prefersDark ? 'dark' : 'light';
  const apply = (theme) => {
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    const color = theme === 'light' ? ${JSON.stringify(THEME_COLORS.light)} : ${JSON.stringify(THEME_COLORS.dark)};
    const listed = typeof document.querySelectorAll === 'function'
      ? document.querySelectorAll('meta[name="theme-color"]')
      : null;
    const metas = listed && listed.length
      ? listed
      : [document.querySelector('meta[name="theme-color"]')].filter(Boolean);
    for (const meta of metas) meta.setAttribute('content', color);
  };
  apply(resolve(read(), media.matches));
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', (event) => {
      const stored = read();
      if (stored === 'light' || stored === 'dark') return;
      apply(resolve(null, event.matches));
    });
  }
})();`;
}
