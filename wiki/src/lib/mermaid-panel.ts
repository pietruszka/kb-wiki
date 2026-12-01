const BOUND = 'data-mermaid-bound';
const NARROW_QUERY = '(max-width: 767px)';
const ZOOM_STEP = 1.25;
const ZOOM_MAX = 4;
const TAP_MS = 300;
const TAP_PX = 30;

type Zoom = { scale: number; x: number; y: number };
type Size = { w: number; h: number };
type Point = { x: number; y: number };

const sessions = new WeakMap<Element, AbortController>();

function eventElement(event: Event): Element | null {
  const target = event.target;
  if (!target || typeof target !== 'object') return null;
  if ('closest' in target && typeof (target as Element).closest === 'function') return target as Element;
  if ('parentElement' in target) return (target as Node).parentElement;
  return null;
}

function ownerDocument(panel: ParentNode): Document | null {
  if (!('ownerDocument' in panel)) return null;
  return (panel as Node).ownerDocument;
}

function isNarrow(doc: Document): boolean {
  const view = doc.defaultView;
  if (!view || typeof view.matchMedia !== 'function') return false;
  return view.matchMedia(NARROW_QUERY).matches;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lengthAttr(element: Element, name: string): number {
  const raw = element.getAttribute(name);
  if (!raw || raw.includes('%')) return 0;
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function contentSvg(canvas: HTMLElement): SVGSVGElement | null {
  const view = canvas.ownerDocument.defaultView;
  const svgs = [...canvas.querySelectorAll('svg')] as SVGSVGElement[];
  const visible = svgs.filter((svg) => {
    if (!view) return true;
    let node: Element | null = svg;
    while (node && node !== canvas) {
      if (view.getComputedStyle(node).display === 'none') return false;
      node = node.parentElement;
    }
    return true;
  });
  return visible[0] ?? svgs[0] ?? null;
}

function contentSize(svg: SVGSVGElement): Size {
  const w = lengthAttr(svg, 'width');
  const h = lengthAttr(svg, 'height');
  if (w > 0 && h > 0) return { w, h };
  const box = svg.getBoundingClientRect();
  return { w: box.width, h: box.height };
}

function viewSize(canvas: HTMLElement): Size {
  const box = canvas.getBoundingClientRect();
  if (box.width > 0 && box.height > 0) return { w: box.width, h: box.height };
  const dialog = canvas.closest('dialog');
  const dialogBox = dialog?.getBoundingClientRect();
  const barBox = dialog?.querySelector('.mermaid-bar')?.getBoundingClientRect();
  if (dialogBox && dialogBox.width > 0 && dialogBox.height > 0) {
    return { w: dialogBox.width, h: Math.max(0, dialogBox.height - (barBox?.height ?? 0)) };
  }
  return { w: canvas.clientWidth, h: canvas.clientHeight };
}

/** Scale that fits the whole chart in the viewport, centred. */
export function mermaidFitZoom(viewWidth: number, viewHeight: number, contentWidth: number, contentHeight: number): Zoom {
  if (viewWidth <= 0 || viewHeight <= 0 || contentWidth <= 0 || contentHeight <= 0) {
    return { scale: 1, x: 0, y: 0 };
  }
  const scale = Math.min(viewWidth / contentWidth, viewHeight / contentHeight);
  return {
    scale,
    x: (viewWidth - contentWidth * scale) / 2,
    y: (viewHeight - contentHeight * scale) / 2,
  };
}

/** Zoom around a point in the canvas, keeping that point fixed. */
export function mermaidZoomAround(zoom: Zoom, nextScale: number, originX: number, originY: number): Zoom {
  const safe = zoom.scale > 0 ? zoom.scale : 1;
  const contentX = (originX - zoom.x) / safe;
  const contentY = (originY - zoom.y) / safe;
  return {
    scale: nextScale,
    x: originX - contentX * nextScale,
    y: originY - contentY * nextScale,
  };
}

function measure(canvas: HTMLElement): { fit: Zoom; view: Size; content: Size } {
  const view = viewSize(canvas);
  const svg = contentSvg(canvas);
  const content = svg ? contentSize(svg) : { w: 0, h: 0 };
  return { fit: mermaidFitZoom(view.w, view.h, content.w, content.h), view, content };
}

function readZoom(dialog: HTMLElement): Zoom {
  const scale = Number(dialog.dataset.mermaidZoom);
  const x = Number(dialog.dataset.mermaidPanX);
  const y = Number(dialog.dataset.mermaidPanY);
  return {
    scale: Number.isFinite(scale) && scale > 0 ? scale : 1,
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
  };
}

function clampPan(zoom: Zoom, view: Size, content: Size): Zoom {
  if (view.w <= 0 || view.h <= 0 || content.w <= 0 || content.h <= 0) return zoom;
  const margin = 48;
  const minX = margin - content.w * zoom.scale;
  const maxX = view.w - margin;
  const minY = margin - content.h * zoom.scale;
  const maxY = view.h - margin;
  return {
    scale: zoom.scale,
    x: clamp(zoom.x, Math.min(minX, maxX), Math.max(minX, maxX)),
    y: clamp(zoom.y, Math.min(minY, maxY), Math.max(minY, maxY)),
  };
}

function commitZoom(dialog: HTMLElement, canvas: HTMLElement, stage: HTMLElement, zoom: Zoom): void {
  const { fit, view, content } = measure(canvas);
  const min = fit.scale > 0 ? fit.scale * 0.5 : 0.25;
  const next = clampPan({ ...zoom, scale: clamp(zoom.scale, min, ZOOM_MAX) }, view, content);
  dialog.dataset.mermaidZoom = String(next.scale);
  dialog.dataset.mermaidPanX = String(next.x);
  dialog.dataset.mermaidPanY = String(next.y);
  stage.style.transform = `translate(${next.x}px, ${next.y}px) scale(${next.scale})`;
}

function localPoint(canvas: HTMLElement, clientX: number, clientY: number): Point {
  const box = canvas.getBoundingClientRect();
  return { x: clientX - box.left, y: clientY - box.top };
}

function mountStage(canvas: HTMLElement): HTMLElement {
  const stage = canvas.ownerDocument.createElement('div');
  stage.className = 'mermaid-stage';
  stage.dataset.mermaidStage = '';
  stage.append(...canvas.childNodes);
  canvas.append(stage);
  return stage;
}

function endZoom(dialog: HTMLElement): void {
  sessions.get(dialog)?.abort();
  sessions.delete(dialog);
}

function toggleFit(canvas: HTMLElement, dialog: HTMLElement, stage: HTMLElement, origin: Point): void {
  const { fit } = measure(canvas);
  const zoom = readZoom(dialog);
  const nearFit = fit.scale > 0 && Math.abs(zoom.scale - fit.scale) / fit.scale < 0.02;
  if (nearFit) {
    dialog.dataset.mermaidZoomMode = 'manual';
    commitZoom(dialog, canvas, stage, mermaidZoomAround(zoom, 1, origin.x, origin.y));
    return;
  }
  dialog.dataset.mermaidZoomMode = 'fit';
  commitZoom(dialog, canvas, stage, fit);
}

function bindGestures(canvas: HTMLElement, dialog: HTMLElement, stage: HTMLElement, signal: AbortSignal): void {
  const pointers = new Map<number, Point>();
  let pan: { id: number; x: number; y: number; startX: number; startY: number; moved: boolean } | null = null;
  let pinch: { distance: number } | null = null;
  let lastTap = 0;
  let lastTapX = 0;
  let lastTapY = 0;

  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // A pointer that is already gone, or a synthetic event, cannot be captured.
      }
      if (pointers.size >= 2) {
        pan = null;
        const [a, b] = [...pointers.values()];
        pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y) };
        return;
      }
      pan = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
      };
    },
    { signal },
  );

  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pinch && pointers.size >= 2) {
        event.preventDefault();
        const [a, b] = [...pointers.values()];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch.distance <= 0 || distance <= 0) return;
        const factor = distance / pinch.distance;
        pinch.distance = distance;
        const mid = localPoint(canvas, (a.x + b.x) / 2, (a.y + b.y) / 2);
        const zoom = readZoom(dialog);
        dialog.dataset.mermaidZoomMode = 'manual';
        commitZoom(dialog, canvas, stage, mermaidZoomAround(zoom, zoom.scale * factor, mid.x, mid.y));
        return;
      }
      if (!pan || pan.id !== event.pointerId) return;
      if (!pan.moved && Math.hypot(event.clientX - pan.startX, event.clientY - pan.startY) <= 4) return;
      pan.moved = true;
      const dx = event.clientX - pan.x;
      const dy = event.clientY - pan.y;
      event.preventDefault();
      pan.x = event.clientX;
      pan.y = event.clientY;
      const zoom = readZoom(dialog);
      dialog.dataset.mermaidZoomMode = 'manual';
      commitZoom(dialog, canvas, stage, { ...zoom, x: zoom.x + dx, y: zoom.y + dy });
    },
    { signal, passive: false },
  );

  const endPointer = (event: PointerEvent) => {
    const tracked = pointers.has(event.pointerId);
    pointers.delete(event.pointerId);
    if (pinch && pointers.size < 2) pinch = null;
    if (!tracked || !pan || pan.id !== event.pointerId) return;
    const moved = pan.moved;
    pan = null;
    if (moved) return;
    const point = localPoint(canvas, event.clientX, event.clientY);
    const now = event.timeStamp || Date.now();
    if (now - lastTap < TAP_MS && Math.hypot(point.x - lastTapX, point.y - lastTapY) < TAP_PX) {
      lastTap = 0;
      toggleFit(canvas, dialog, stage, point);
      return;
    }
    lastTap = now;
    lastTapX = point.x;
    lastTapY = point.y;
  };
  canvas.addEventListener('pointerup', endPointer, { signal });
  canvas.addEventListener('pointercancel', endPointer, { signal });
}

function enableFullscreen(dialog: HTMLElement, canvas: HTMLElement, doc: Document): void {
  dialog.dataset.mermaidFullscreen = 'true';
  const stage = mountStage(canvas);
  dialog.dataset.mermaidZoomMode = 'fit';
  commitZoom(dialog, canvas, stage, measure(canvas).fit);
  endZoom(dialog);
  const controller = new AbortController();
  sessions.set(dialog, controller);
  bindGestures(canvas, dialog, stage, controller.signal);
  const view = doc.defaultView;
  view?.addEventListener(
    'resize',
    () => {
      if (dialog.dataset.mermaidActive !== '1' || dialog.dataset.mermaidZoomMode !== 'fit') return;
      commitZoom(dialog, canvas, stage, measure(canvas).fit);
    },
    { signal: controller.signal },
  );
  view?.requestAnimationFrame(() => {
    if (dialog.dataset.mermaidActive !== '1' || dialog.dataset.mermaidZoomMode !== 'fit') return;
    commitZoom(dialog, canvas, stage, measure(canvas).fit);
  });
  if (view && dialog.dataset.mermaidHistory !== '1') {
    view.history.pushState({ mermaidExpand: true }, '');
    dialog.dataset.mermaidHistory = '1';
  }
}

function ensureDialogHooks(panel: ParentNode, dialog: HTMLElement): void {
  if (dialog.dataset.mermaidHooks === '1') return;
  dialog.dataset.mermaidHooks = '1';
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeMermaid(panel, false);
  });
  dialog.addEventListener('close', () => {
    closeMermaid(panel, false);
  });
}

function popHistory(doc: Document): void {
  const view = doc.defaultView;
  if (!view) return;
  doc.documentElement.dataset.mermaidIgnorePop = '1';
  try {
    view.history.back();
  } catch {
    delete doc.documentElement.dataset.mermaidIgnorePop;
  }
}

/** Show or hide the fence that was rendered into the panel. */
export function toggleMermaidSource(panel: ParentNode): void {
  const source = panel.querySelector<HTMLElement>('[data-mermaid-source]');
  const button = panel.querySelector<HTMLElement>('[data-mermaid-action="source"]');
  if (!source || !button) return;
  const willOpen = source.hasAttribute('hidden');
  source.toggleAttribute('hidden', !willOpen);
  button.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
}

/** Open a larger copy of the diagram. A narrow viewport fills the screen and can zoom. */
export function expandMermaid(panel: ParentNode): void {
  const dialog = panel.querySelector('dialog');
  const canvas = panel.querySelector<HTMLElement>('[data-mermaid-dialog-canvas]');
  const live = panel.querySelector('.mermaid-canvas:not([data-mermaid-dialog-canvas])');
  if (!dialog || !canvas || !live) return;
  const doc = ownerDocument(panel);
  if (!doc) return;
  ensureDialogHooks(panel, dialog);
  canvas.replaceChildren(...[...live.children].map((child) => child.cloneNode(true)));
  dialog.dataset.mermaidActive = '1';
  const modal = dialog as HTMLDialogElement;
  try {
    if (typeof modal.showModal === 'function' && !modal.open) modal.showModal();
    else dialog.setAttribute('open', '');
  } catch {
    dialog.setAttribute('open', '');
  }
  doc.documentElement.classList.add('mermaid-scroll-lock');
  if (isNarrow(doc)) enableFullscreen(dialog, canvas, doc);
  dialog.querySelector<HTMLElement>('[data-mermaid-action="close"]')?.focus();
}

/** Close the expanded diagram and return focus to the button that opened it. */
export function closeMermaid(panel: ParentNode, fromPop = false): void {
  const dialog = panel.querySelector('dialog');
  if (!dialog || dialog.dataset.mermaidActive !== '1') return;
  const doc = ownerDocument(panel);
  dialog.dataset.mermaidActive = '';
  endZoom(dialog);
  panel.querySelector('[data-mermaid-dialog-canvas]')?.replaceChildren();
  const pushed = dialog.dataset.mermaidHistory === '1';
  delete dialog.dataset.mermaidHistory;
  delete dialog.dataset.mermaidFullscreen;
  delete dialog.dataset.mermaidZoom;
  delete dialog.dataset.mermaidPanX;
  delete dialog.dataset.mermaidPanY;
  delete dialog.dataset.mermaidZoomMode;
  const modal = dialog as HTMLDialogElement;
  if (modal.open && typeof modal.close === 'function') modal.close();
  else dialog.removeAttribute('open');
  if (doc) doc.documentElement.classList.remove('mermaid-scroll-lock');
  if (pushed && !fromPop && doc) popHistory(doc);
  panel.querySelector<HTMLElement>('[data-mermaid-action="expand"]')?.focus();
}

function zoomMermaid(panel: ParentNode, action: 'zoom-in' | 'zoom-out' | 'zoom-fit'): void {
  const dialog = panel.querySelector('dialog');
  const canvas = panel.querySelector<HTMLElement>('[data-mermaid-dialog-canvas]');
  const stage = canvas?.querySelector<HTMLElement>('[data-mermaid-stage]');
  if (!dialog || !canvas || !stage || dialog.dataset.mermaidActive !== '1') return;
  const { fit, view } = measure(canvas);
  if (action === 'zoom-fit') {
    dialog.dataset.mermaidZoomMode = 'fit';
    commitZoom(dialog, canvas, stage, fit);
    return;
  }
  const zoom = readZoom(dialog);
  const factor = action === 'zoom-in' ? ZOOM_STEP : 1 / ZOOM_STEP;
  dialog.dataset.mermaidZoomMode = 'manual';
  commitZoom(dialog, canvas, stage, mermaidZoomAround(zoom, zoom.scale * factor, view.w / 2, view.h / 2));
}

const watchedCanvases = new WeakSet<HTMLElement>();

function scrollTrack(canvas: HTMLElement): HTMLElement | undefined {
  const panel = canvas.closest('.mermaid-panel');
  if (!panel) return undefined;
  return [...panel.children].find((child) => child.classList.contains('mermaid-scroll')) as HTMLElement | undefined;
}

function syncMermaidScroll(canvas: HTMLElement): void {
  const viewport = canvas.parentElement;
  const track = scrollTrack(canvas);
  if (!viewport || !track) return;
  const max = canvas.scrollWidth - canvas.clientWidth;
  const overflow = max > 1;
  viewport.toggleAttribute('data-mermaid-overflow', overflow);
  track.toggleAttribute('data-mermaid-overflow', overflow);
  const thumb = track.querySelector<HTMLElement>('.mermaid-scroll-thumb');
  if (!thumb || !overflow) return;
  const trackWidth = track.clientWidth;
  if (trackWidth <= 0) {
    const view = canvas.ownerDocument.defaultView;
    if (view && canvas.dataset.mermaidThumbWait !== '1') {
      canvas.dataset.mermaidThumbWait = '1';
      view.requestAnimationFrame(() => syncMermaidScroll(canvas));
    }
    return;
  }
  delete canvas.dataset.mermaidThumbWait;
  const ratio = canvas.scrollWidth > 0 ? canvas.clientWidth / canvas.scrollWidth : 1;
  const thumbWidth = Math.min(trackWidth, Math.max(24, ratio * trackWidth));
  const travel = Math.max(0, trackWidth - thumbWidth);
  const left = (canvas.scrollLeft / max) * travel;
  thumb.style.width = `${thumbWidth}px`;
  thumb.style.transform = `translateX(${left}px)`;
}

function watchCanvas(canvas: HTMLElement, resize: ResizeObserver | undefined): void {
  if (watchedCanvases.has(canvas)) return;
  watchedCanvases.add(canvas);
  canvas.addEventListener('scroll', () => syncMermaidScroll(canvas), { passive: true });
  resize?.observe(canvas);
  const track = scrollTrack(canvas);
  if (track) resize?.observe(track);
  for (const svg of canvas.querySelectorAll('svg')) resize?.observe(svg);
  syncMermaidScroll(canvas);
}

function watchMermaidScroll(doc: Document): void {
  const view = doc.defaultView;
  const Resize = view?.ResizeObserver;
  const resize = Resize
    ? new Resize(() => {
        for (const canvas of doc.querySelectorAll<HTMLElement>('.mermaid-viewport > .mermaid-canvas')) {
          syncMermaidScroll(canvas);
        }
      })
    : undefined;
  const attach = () => {
    for (const canvas of doc.querySelectorAll<HTMLElement>('.mermaid-viewport > .mermaid-canvas')) {
      watchCanvas(canvas, resize);
    }
  };
  attach();
  view?.addEventListener('resize', () => {
    for (const canvas of doc.querySelectorAll<HTMLElement>('.mermaid-viewport > .mermaid-canvas')) {
      syncMermaidScroll(canvas);
    }
  });
  if (view?.MutationObserver && doc.body) {
    const mutations = new view.MutationObserver(() => attach());
    mutations.observe(doc.body, { childList: true, subtree: true });
  }
  view?.requestAnimationFrame(() => attach());
}

/** One listener for every panel on the page. */
export function bindMermaidPanels(doc: Document): void {
  if (doc.documentElement.hasAttribute(BOUND)) return;
  doc.documentElement.setAttribute(BOUND, '');
  watchMermaidScroll(doc);
  doc.addEventListener('click', (event) => {
    const target = eventElement(event);
    if (!target) return;
    if (target.tagName === 'DIALOG' && target.classList.contains('mermaid-dialog')) {
      const panel = target.closest('[data-testid="wiki.mermaid"]');
      if (panel) closeMermaid(panel, false);
      return;
    }
    const button = target.closest<HTMLElement>('[data-mermaid-action]');
    if (!button) return;
    const panel = button.closest('[data-testid="wiki.mermaid"]');
    if (!panel) return;
    const action = button.dataset.mermaidAction;
    if (action === 'source') toggleMermaidSource(panel);
    if (action === 'expand') expandMermaid(panel);
    if (action === 'close') closeMermaid(panel, false);
    if (action === 'zoom-in' || action === 'zoom-out' || action === 'zoom-fit') zoomMermaid(panel, action);
  });
  doc.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const open = doc.querySelector('dialog.mermaid-dialog[open]');
    const panel = open?.closest('[data-testid="wiki.mermaid"]');
    if (panel) closeMermaid(panel, false);
  });
  doc.defaultView?.addEventListener('popstate', () => {
    if (doc.documentElement.dataset.mermaidIgnorePop === '1') {
      delete doc.documentElement.dataset.mermaidIgnorePop;
      return;
    }
    const open = doc.querySelector('dialog.mermaid-dialog[open]');
    const panel = open?.closest('[data-testid="wiki.mermaid"]');
    if (panel) closeMermaid(panel, true);
  });
}
