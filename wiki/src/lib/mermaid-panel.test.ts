import { Window } from 'happy-dom';
import { afterEach, expect, test } from 'vitest';
import { bindMermaidPanels, closeMermaid, expandMermaid } from './mermaid-panel';

const windows: Window[] = [];

afterEach(() => {
  for (const view of windows) view.close();
  windows.length = 0;
});

function mount(width: number): { view: Window; panel: HTMLElement; dialog: HTMLDialogElement; expand: HTMLElement } {
  const view = new Window({ width, height: 800, url: 'https://example.test/kb-wiki/page' });
  windows.push(view);
  view.document.body.innerHTML = [
    '<figure data-testid="wiki.mermaid">',
    '<button type="button" data-mermaid-action="expand" data-testid="wiki.mermaid.expand">[ expand ]</button>',
    '<div class="mermaid-canvas"><svg width="900" height="600"></svg></div>',
    '<dialog class="mermaid-dialog">',
    '<button type="button" data-mermaid-action="zoom-out" aria-label="Zoom out">−</button>',
    '<button type="button" data-mermaid-action="zoom-fit" aria-label="Fit chart">fit</button>',
    '<button type="button" data-mermaid-action="zoom-in" aria-label="Zoom in">+</button>',
    '<button type="button" data-mermaid-action="close">[ close ]</button>',
    '<div class="mermaid-canvas" data-mermaid-dialog-canvas></div>',
    '</dialog>',
    '</figure>',
  ].join('');
  const panel = view.document.querySelector('[data-testid="wiki.mermaid"]') as unknown as HTMLElement;
  const canvas = panel.querySelector('[data-mermaid-dialog-canvas]') as HTMLElement;
  canvas.getBoundingClientRect = () =>
    ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 300,
      bottom: 400,
      width: 300,
      height: 400,
      toJSON() {
        return {};
      },
    }) as DOMRect;
  return {
    view,
    panel,
    dialog: panel.querySelector('dialog') as unknown as HTMLDialogElement,
    expand: panel.querySelector('[data-testid="wiki.mermaid.expand"]') as unknown as HTMLElement,
  };
}

function click(view: Window, selector: string): void {
  (view.document.querySelector(selector) as unknown as HTMLElement).click();
}

test('a narrow expand view opens, locks scroll, and close returns focus', () => {
  const { view, panel, dialog, expand } = mount(390);
  bindMermaidPanels(view.document as unknown as Document);
  expandMermaid(panel);

  expect(dialog.open).toBe(true);
  expect(dialog.dataset.mermaidFullscreen).toBe('true');
  expect(dialog.querySelector('[data-mermaid-dialog-canvas]')!.innerHTML).toContain('<svg');
  expect(view.document.documentElement.classList.contains('mermaid-scroll-lock')).toBe(true);

  click(view, '[data-mermaid-action="close"]');
  expect(dialog.open).toBe(false);
  expect(view.document.documentElement.classList.contains('mermaid-scroll-lock')).toBe(false);
  expect(view.document.activeElement).toBe(expand);
});

test('escape and back close the expanded chart and return focus', () => {
  const { view, panel, dialog, expand } = mount(390);
  bindMermaidPanels(view.document as unknown as Document);

  expandMermaid(panel);
  view.document.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(dialog.open).toBe(false);
  expect(view.document.activeElement).toBe(expand);

  expandMermaid(panel);
  expect(view.history.state).toEqual({ mermaidExpand: true });
  view.history.back();
  expect(dialog.open).toBe(false);
  expect(view.document.activeElement).toBe(expand);
});

test('zoom controls change the zoom state and fit resets it', () => {
  const { view, panel, dialog } = mount(390);
  bindMermaidPanels(view.document as unknown as Document);
  expandMermaid(panel);

  const fitted = Number(dialog.dataset.mermaidZoom);
  expect(fitted).toBeGreaterThan(0);
  expect(fitted).toBeLessThan(1);

  click(view, '[data-mermaid-action="zoom-in"]');
  const zoomed = Number(dialog.dataset.mermaidZoom);
  expect(zoomed).toBeGreaterThan(fitted);

  click(view, '[data-mermaid-action="zoom-out"]');
  expect(Number(dialog.dataset.mermaidZoom)).toBeCloseTo(fitted, 5);

  click(view, '[data-mermaid-action="zoom-in"]');
  click(view, '[data-mermaid-action="zoom-in"]');
  expect(Number(dialog.dataset.mermaidZoom)).toBeGreaterThan(fitted);
  click(view, '[data-mermaid-action="zoom-fit"]');
  expect(Number(dialog.dataset.mermaidZoom)).toBeCloseTo(fitted, 5);
  expect(dialog.dataset.mermaidZoomMode).toBe('fit');
});

function chartMarkup(): string {
  return [
    '<figure class="mermaid-panel" data-testid="wiki.mermaid">',
    '<div class="mermaid-viewport"><div class="mermaid-canvas"><svg></svg></div></div>',
    '<div class="mermaid-scroll"><span class="mermaid-scroll-thumb"></span></div>',
    '</figure>',
  ].join('');
}

function stubWidth(element: HTMLElement, read: () => number): void {
  Object.defineProperty(element, 'scrollWidth', { configurable: true, get: read });
  Object.defineProperty(element, 'clientWidth', { configurable: true, get: read });
}

test('a chart inserted after bind gets a scroll thumb', async () => {
  const view = new Window({ width: 390, height: 800, url: 'https://example.test/kb-wiki/page' });
  windows.push(view);
  view.document.body.innerHTML = '<main></main>';
  bindMermaidPanels(view.document as unknown as Document);

  const main = view.document.querySelector('main');
  if (!main) throw new Error('missing main');
  main.innerHTML = chartMarkup();
  const canvas = main.querySelector('.mermaid-canvas') as unknown as HTMLElement;
  const track = main.querySelector('.mermaid-scroll') as unknown as HTMLElement;
  stubWidth(canvas, () => 900);
  Object.defineProperty(canvas, 'clientWidth', { configurable: true, get: () => 300 });
  stubWidth(track, () => 280);

  await new Promise((resolve) => setTimeout(resolve, 0));

  const thumb = track.querySelector('.mermaid-scroll-thumb') as HTMLElement;
  expect(track.hasAttribute('data-mermaid-overflow')).toBe(true);
  expect(Number.parseFloat(thumb.style.width)).toBeGreaterThan(0);
});

test('a late chart measures its thumb once the track has a width', async () => {
  const view = new Window({ width: 390, height: 800, url: 'https://example.test/kb-wiki/page' });
  windows.push(view);
  let frames = 0;
  const native = view.requestAnimationFrame.bind(view);
  view.requestAnimationFrame = (callback: FrameRequestCallback) =>
    native(() => {
      frames += 1;
      callback(0);
    });
  view.document.body.innerHTML = '<main></main>';
  bindMermaidPanels(view.document as unknown as Document);

  const main = view.document.querySelector('main');
  if (!main) throw new Error('missing main');
  main.innerHTML = chartMarkup();
  const canvas = main.querySelector('.mermaid-canvas') as unknown as HTMLElement;
  const track = main.querySelector('.mermaid-scroll') as unknown as HTMLElement;
  stubWidth(canvas, () => 900);
  Object.defineProperty(canvas, 'clientWidth', { configurable: true, get: () => 300 });
  Object.defineProperty(track, 'clientWidth', { configurable: true, get: () => (frames > 1 ? 280 : 0) });

  await new Promise((resolve) => setTimeout(resolve, 50));

  const thumb = track.querySelector('.mermaid-scroll-thumb') as HTMLElement;
  expect(Number.parseFloat(thumb.style.width)).toBeGreaterThan(0);
});

test('a wide viewport keeps the plain expand dialog', () => {
  const { view, panel, dialog, expand } = mount(1024);
  const length = view.history.length;
  expandMermaid(panel);

  expect(dialog.open).toBe(true);
  expect(dialog.dataset.mermaidFullscreen).toBeUndefined();
  expect(dialog.dataset.mermaidZoom).toBeUndefined();
  expect(view.history.length).toBe(length);
  expect(dialog.querySelector('[data-mermaid-stage]')).toBeNull();

  closeMermaid(panel);
  expect(dialog.open).toBe(false);
  expect(view.document.activeElement).toBe(expand);
  expect(view.document.documentElement.classList.contains('mermaid-scroll-lock')).toBe(false);
});
