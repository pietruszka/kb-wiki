import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import {
  edgePalette,
  loopEdgeIds,
  themeCss,
  themeVariables,
  withFlowchartRoles,
  type MermaidEdgePalette,
  type MermaidTheme,
} from './mermaid-theme';

export type { MermaidTheme };

const require = createRequire(import.meta.url);

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  process.env.CHROME_BIN,
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/opt/google/chrome/chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

let browserPromise: Promise<Browser> | null = null;
let pagePromise: Promise<Page> | null = null;
let renderQueue: Promise<unknown> = Promise.resolve();
let sequence = 0;
let fontCssCache: string | null = null;

function chromeExecutable(): string {
  const found = CHROME_CANDIDATES.find((candidate) => candidate && existsSync(candidate));
  if (!found) {
    throw new Error(
      'Mermaid rendering needs Chrome. Install Google Chrome or set CHROME_PATH to the executable.',
    );
  }
  return found;
}

function mermaidScriptPath(): string {
  return require.resolve('mermaid/dist/mermaid.min.js');
}

function fontFace(family: string, weight: number, file: string): string {
  const bytes = readFileSync(file).toString('base64');
  return `@font-face { font-family: '${family}'; font-style: normal; font-weight: ${weight}; font-display: block; src: url(data:font/woff2;base64,${bytes}) format('woff2'); }`;
}

/** Inter Medium is the node face. The headless page must measure with that face. */
function measurementCss(): string {
  if (fontCssCache) return fontCssCache;
  fontCssCache = [
    fontFace('Inter', 500, require.resolve('@fontsource/inter/files/inter-latin-500-normal.woff2')),
    fontFace('Inter', 400, require.resolve('@fontsource/inter/files/inter-latin-400-normal.woff2')),
    fontFace(
      'JetBrains Mono',
      400,
      require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
    ),
    'html, body { margin: 0; font-family: Inter, sans-serif; font-weight: 500; font-size: 13px; }',
    'span.edgeLabel, .edgeLabel span { font-family: "JetBrains Mono", ui-monospace, monospace !important; font-size: 10px !important; font-weight: 400 !important; line-height: 14px !important; }',
  ].join('\n');
  return fontCssCache;
}

async function openPage(): Promise<Page> {
  const browser = await puppeteer.launch({
    executablePath: chromeExecutable(),
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });
  browserPromise = Promise.resolve(browser);
  try {
    const page = await browser.newPage();
    await page.setContent('<!doctype html><html><body></body></html>', { waitUntil: 'domcontentloaded' });
    await page.addStyleTag({ content: measurementCss() });
    await page.evaluate(async () => {
      await document.fonts.load('500 13px Inter');
      await document.fonts.load('400 10px "JetBrains Mono"');
      await document.fonts.ready;
    });
    await page.addScriptTag({ path: mermaidScriptPath() });
    return page;
  } catch (error) {
    browserPromise = null;
    await browser.close();
    throw error;
  }
}

async function browserPage(): Promise<Page> {
  if (!pagePromise) {
    pagePromise = openPage().catch((error: unknown) => {
      pagePromise = null;
      browserPromise = null;
      throw error;
    });
  }
  return pagePromise;
}

/** Drop the shared browser. Safe to call when none was opened. */
export async function closeMermaidBrowser(): Promise<void> {
  const pending = browserPromise;
  browserPromise = null;
  pagePromise = null;
  if (!pending) return;
  try {
    const browser = await pending;
    await browser.close();
  } catch {
    // The browser is already gone.
  }
}

type RenderArgs = {
  diagram: string;
  palette: MermaidEdgePalette;
  loopIds: string[];
  elementId: string;
  variables: Record<string, string | number | boolean>;
  css: string;
};

/**
 * Runs inside the headless page. Measures with the loaded faces, then paints
 * edge roles and open chevrons onto the SVG mermaid returned.
 */
async function renderDiagram(args: RenderArgs): Promise<string> {
  function nodeIdFromDomId(domId: string): string {
    const marker = 'flowchart-';
    const at = domId.lastIndexOf(marker);
    if (at < 0) return '';
    return domId.slice(at + marker.length).replace(/-\d+$/, '');
  }

  function edgeEnds(edgeId: string, nodeIds: string[]): { from: string; to: string } | null {
    const sorted = [...nodeIds].sort((left, right) => right.length - left.length);
    for (const from of sorted) {
      const prefix = `L_${from}_`;
      if (!edgeId.startsWith(prefix)) continue;
      const rest = edgeId.slice(prefix.length);
      for (const to of sorted) {
        if (rest.startsWith(`${to}_`)) return { from, to };
      }
    }
    return null;
  }

  function edgeRole(
    text: string,
    edgeId: string,
    loops: Set<string>,
    from: DOMTokenList | undefined,
    to: DOMTokenList | undefined,
  ): 'loop' | 'yes' | 'no' | 'key' | 'line' {
    if (text === 'loop' || loops.has(edgeId)) return 'loop';
    if (text === 'yes') return 'yes';
    if (text === 'no') return 'no';
    if (to?.contains('ok')) return 'yes';
    if (to?.contains('warn') || to?.contains('loop')) return 'no';
    if (from?.contains('key')) return 'key';
    return 'line';
  }

  function paintLabel(label: Element | null, color: string): void {
    if (!label) return;
    for (const node of label.querySelectorAll<HTMLElement | SVGElement>('span, p, text, tspan')) {
      node.style.setProperty('color', color, 'important');
      node.style.setProperty('fill', color, 'important');
      node.style.setProperty('background', 'transparent', 'important');
      node.style.setProperty('font-family', '"JetBrains Mono", ui-monospace, monospace', 'important');
      node.style.setProperty('font-size', '10px', 'important');
      node.style.setProperty('font-weight', '400', 'important');
    }
  }

  function paintEdges(svg: SVGSVGElement, palette: MermaidEdgePalette, loopIds: string[]): void {
    const nodes = new Map<string, DOMTokenList>();
    for (const node of svg.querySelectorAll('g.node')) {
      const id = nodeIdFromDomId(node.getAttribute('id') ?? '');
      if (id) nodes.set(id, node.classList);
    }
    const loops = new Set(loopIds);
    for (const path of svg.querySelectorAll<SVGPathElement>('path[data-id]')) {
      const edgeId = path.getAttribute('data-id') ?? '';
      const label = svg.querySelector(`.edgeLabel [data-id="${CSS.escape(edgeId)}"]`);
      const text = (label?.textContent ?? '').trim().toLowerCase();
      const ends = edgeEnds(edgeId, [...nodes.keys()]);
      const from = ends ? nodes.get(ends.from) : undefined;
      const to = ends ? nodes.get(ends.to) : undefined;
      const role = edgeRole(text, edgeId, loops, from, to);
      const color =
        role === 'yes' ? palette.yes : role === 'no' || role === 'loop' ? palette.no : role === 'key' ? palette.key : palette.line;
      path.style.setProperty('stroke', color, 'important');
      path.style.setProperty('stroke-width', '1.25px', 'important');
      path.style.setProperty('fill', 'none', 'important');
      if (role === 'loop') path.style.setProperty('stroke-dasharray', '4 4', 'important');
      path.style.setProperty('filter', role === 'key' ? `drop-shadow(0 0 4px ${palette.keyGlow})` : 'none', 'important');
      paintLabel(label, color);
    }
  }

  function paintChevrons(svg: SVGSVGElement): void {
    for (const marker of svg.querySelectorAll('marker')) {
      const id = marker.id;
      const end = id.includes('pointEnd');
      const start = id.includes('pointStart');
      if (!end && !start) continue;
      const path = marker.querySelector('path');
      if (!path) continue;
      // Open chevron from the mockup: 6px deep, 8px tall, 1.25px stroke, inset so the stroke stays inside the marker.
      marker.setAttribute('viewBox', '0 0 7 8');
      marker.setAttribute('refX', end ? '6' : '1');
      marker.setAttribute('refY', '4');
      marker.setAttribute('markerWidth', '7');
      marker.setAttribute('markerHeight', '8');
      marker.setAttribute('markerUnits', 'userSpaceOnUse');
      marker.setAttribute('orient', 'auto');
      path.setAttribute('d', end ? 'M 0.7 0.7 L 6 4 L 0.7 7.3' : 'M 6.3 0.7 L 1 4 L 6.3 7.3');
      path.setAttribute('fill', 'none');
      path.style.setProperty('fill', 'none', 'important');
      path.style.setProperty('stroke', 'context-stroke', 'important');
      path.style.setProperty('stroke-width', '1.25', 'important');
      path.style.setProperty('stroke-linecap', 'butt', 'important');
      path.style.setProperty('stroke-linejoin', 'miter', 'important');
      path.style.setProperty('stroke-dasharray', 'none', 'important');
    }
  }

  await document.fonts.load('500 13px Inter');
  await document.fonts.load('400 10px "JetBrains Mono"');
  await document.fonts.ready;
  const api = (
    globalThis as {
      mermaid?: {
        initialize: (config: unknown) => void;
        render: (id: string, text: string) => Promise<{ svg: string }>;
      };
    }
  ).mermaid;
  if (!api) throw new Error('Mermaid did not load in the browser');
  api.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    suppressErrorRendering: true,
    theme: 'base',
    look: 'classic',
    layout: 'elk',
    htmlLabels: true,
    fontFamily: 'Inter, sans-serif',
    themeVariables: args.variables,
    themeCSS: args.css,
    flowchart: {
      useMaxWidth: false,
      padding: 10,
      wrappingWidth: 2400,
      curve: 'linear',
      nodeSpacing: 36,
      rankSpacing: 42,
      diagramPadding: 8,
    },
    elk: { mergeEdges: false, straightenEdges: true },
  });
  const rendered = await api.render(args.elementId, args.diagram);
  const holder = document.createElement('div');
  holder.innerHTML = rendered.svg;
  const svg = holder.querySelector('svg');
  if (!svg) throw new Error('Mermaid returned no SVG');
  paintEdges(svg, args.palette, args.loopIds);
  paintChevrons(svg);
  return holder.innerHTML;
}

async function renderOnPage(source: string, theme: MermaidTheme, id: string): Promise<string> {
  const page = await browserPage();
  const args: RenderArgs = {
    diagram: withFlowchartRoles(source, theme),
    palette: edgePalette(theme),
    loopIds: loopEdgeIds(source),
    elementId: id,
    variables: themeVariables(theme),
    css: themeCss(),
  };
  return page.evaluate(renderDiagram, args);
}

/** Confirm the built panel still parses in a browser, styles and all. */
export async function hiddenMermaidSource(html: string): Promise<boolean> {
  const host = await browserPage();
  const page = await host.browser().newPage();
  try {
    await page.setContent(html, { waitUntil: 'domcontentloaded' });
    return page.evaluate(() => {
      const source = document.querySelector('[data-mermaid-source]');
      const dark = document.querySelector('[data-mermaid-theme="dark"] svg');
      const light = document.querySelector('[data-mermaid-theme="light"] svg');
      return Boolean(source?.hasAttribute('hidden') && dark && light);
    });
  } finally {
    await page.close();
  }
}

/** Render one diagram. Calls are serialized on a single Chrome page. */
export function renderMermaidSvg(source: string, theme: MermaidTheme): Promise<string> {
  const id = `kbwiki${++sequence}${theme}`;
  const run = renderQueue.then(() => renderOnPage(source, theme, id));
  renderQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}
