import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
import { afterEach, expect, test } from 'vitest';
import Index from '../pages/index.astro';
import { GITHUB_URL } from '../lib/nav';
import { renderPage } from './render';

const windows: Window[] = [];
const DESKTOP_HINT = 'hover a node → linked page';
const MOBILE_HINT = 'swipe to scroll · [ expand ] to fit and zoom';

afterEach(() => {
  for (const view of windows) view.close();
  windows.length = 0;
});

function sourceCss(): string {
  const dir = fileURLToPath(new URL('../styles/', import.meta.url));
  const files = ['tokens.css', 'wiki.css', 'home.css', 'log.css', 'graph.css', 'search.css', 'docs.css', 'global.css'];
  return files
    .map((name) => readFileSync(`${dir}/${name}`, 'utf8'))
    .join('\n')
    .replace(/^@import[^;]+;/gm, '');
}

type Node = {
  parentElement: Node | null;
  textContent: string | null;
  getAttribute(name: string): string | null;
  open?: boolean;
  querySelector(selector: string): Node | null;
};

function shown(view: Window, element: Node | null): boolean {
  let node = element;
  while (node) {
    if (view.getComputedStyle(node as never).display === 'none') return false;
    node = node.parentElement;
  }
  return element !== null;
}

function query(view: Window, selector: string): Node | null {
  return view.document.querySelector(selector) as unknown as Node | null;
}

function mount(width: number, html: string): Window {
  const view = new Window({ width, height: 900, url: 'https://example.test/kb-wiki/' });
  windows.push(view);
  const styled = html.includes('</head>')
    ? html.replace('</head>', `<style>${sourceCss()}</style></head>`)
    : `<style>${sourceCss()}</style>${html}`;
  view.document.write(styled);
  view.document.close();
  return view;
}

test('the mobile menu holds the theme toggle and the GitHub link, and chart hints follow the viewport', async () => {
  const page = await renderPage(Index, '/kb-wiki/');
  const chart = [
    '<article class="article">',
    '<figure class="mermaid-panel" data-testid="wiki.mermaid">',
    '<div class="mermaid-viewport" data-mermaid-overflow>',
    '<div class="mermaid-canvas"></div>',
    '<div class="mermaid-fade"></div>',
    '</div>',
    '<div class="mermaid-scroll" data-mermaid-overflow><span class="mermaid-scroll-thumb"></span></div>',
    `<p class="mermaid-hint mermaid-hint-desktop">${DESKTOP_HINT}</p>`,
    `<p class="mermaid-hint mermaid-hint-mobile">${MOBILE_HINT}</p>`,
    '</figure>',
    '</article>',
  ].join('');
  const html = page.replace('</body>', `${chart}</body>`);

  const narrow = mount(390, html);
  const menu = query(narrow, 'details.nav');
  expect(menu).toBeTruthy();
  if (menu) menu.open = true;

  const menuToggle = query(narrow, '.nav-list [data-testid="theme.toggle"]');
  const menuGithub = query(narrow, '.nav-list a.github');
  expect(menuToggle).toBeTruthy();
  expect(menuGithub?.textContent).toContain('GitHub');
  expect(menuGithub?.getAttribute('href')).toBe(GITHUB_URL);
  expect(shown(narrow, menuToggle)).toBe(true);
  expect(shown(narrow, menuGithub)).toBe(true);
  expect(shown(narrow, query(narrow, '.topbar-end [data-testid="theme.toggle"]'))).toBe(false);
  expect(shown(narrow, query(narrow, '.topbar-end a.github'))).toBe(false);
  expect(shown(narrow, query(narrow, '.search-icon'))).toBe(false);
  expect(query(narrow, '[data-testid="layout.menu"] svg')).toBeTruthy();
  expect(shown(narrow, query(narrow, '.mermaid-hint-mobile'))).toBe(true);
  expect(query(narrow, '.mermaid-hint-mobile')?.textContent).toBe(MOBILE_HINT);
  expect(shown(narrow, query(narrow, '.mermaid-hint-desktop'))).toBe(false);
  expect(shown(narrow, query(narrow, '.mermaid-fade'))).toBe(true);
  expect(shown(narrow, query(narrow, '.mermaid-scroll'))).toBe(true);
  expect(shown(narrow, query(narrow, '.header-rule'))).toBe(true);

  const wide = mount(1280, html);
  expect(shown(wide, query(wide, '.topbar-end [data-testid="theme.toggle"]'))).toBe(true);
  expect(shown(wide, query(wide, '.topbar-end a.github'))).toBe(true);
  expect(shown(wide, query(wide, '.nav-list [data-testid="theme.toggle"]'))).toBe(false);
  expect(shown(wide, query(wide, '.nav-list a.github'))).toBe(false);
  expect(shown(wide, query(wide, '.search-icon'))).toBe(true);
  expect(shown(wide, query(wide, '.mermaid-hint-desktop'))).toBe(true);
  expect(query(wide, '.mermaid-hint-desktop')?.textContent).toBe(DESKTOP_HINT);
  expect(shown(wide, query(wide, '.mermaid-hint-mobile'))).toBe(false);
  expect(shown(wide, query(wide, '.mermaid-fade'))).toBe(false);
  expect(shown(wide, query(wide, '.mermaid-scroll'))).toBe(false);
  expect(shown(wide, query(wide, '.header-rule'))).toBe(false);
});
