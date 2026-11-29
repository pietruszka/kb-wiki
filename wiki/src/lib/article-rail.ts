export type HeadingSpot = {
  id: string;
  top: number;
};

/**
 * The section in view. A heading counts once its top crosses `line`.
 * Before that, the first heading stays current.
 */
export function activeHeadingId(spots: readonly HeadingSpot[], line: number): string | null {
  let current: string | null = null;
  for (const spot of spots) {
    if (spot.top <= line) current = spot.id;
  }
  return current ?? spots[0]?.id ?? null;
}

/** 0 at the start of the article, 100 once the end has reached the viewport. */
export function readPercent(scrollY: number, start: number, height: number, viewport: number): number {
  const travel = height - viewport;
  if (travel <= 0) return 100;
  const ratio = (scrollY - start) / travel;
  if (ratio <= 0) return 0;
  if (ratio >= 1) return 100;
  return Math.round(ratio * 100);
}

const SPY_LINE = 96;

/** Highlight the contents entry for the heading at the top of the viewport, and the read meter. */
export function bindArticleRail(root: ParentNode): void {
  const toc = root.querySelector('[data-testid="wiki.toc"]');
  if (!(toc instanceof HTMLElement) || toc.dataset.railBound === 'true') return;
  toc.dataset.railBound = 'true';
  const view = root.ownerDocument?.defaultView;
  if (!view) return;

  const links = [...toc.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
  const currentLabel = root.querySelector('[data-testid="wiki.toc.current"]');
  const currentCount = root.querySelector('[data-testid="wiki.toc.count"]');
  const read = root.querySelector('[data-testid="wiki.toc.read"]');
  const bar = root.querySelector('[data-testid="wiki.toc.bar"]');
  const intro = root.querySelector('.docs-title');
  const copy = root.querySelector('.docs-sources');

  const apply = (id: string | null) => {
    const index = links.findIndex((link) => link.getAttribute('href') === `#${id}`);
    links.forEach((link, item) => {
      if (item === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    const active = index >= 0 ? links[index] : undefined;
    const text = active?.querySelector('.toc-text')?.textContent?.trim();
    if (currentLabel && text) currentLabel.textContent = text;
    if (currentCount) currentCount.textContent = `${Math.max(index, 0) + 1}/${links.length}`;
  };

  let frame = 0;
  const measure = () => {
    frame = 0;
    const spots = links.flatMap((link) => {
      const id = link.getAttribute('href')?.slice(1) ?? '';
      const heading = id ? root.ownerDocument?.getElementById(id) : null;
      if (!heading) return [];
      return [{ id, top: heading.getBoundingClientRect().top }];
    });
    apply(activeHeadingId(spots, SPY_LINE));
    if (read && intro instanceof HTMLElement && copy instanceof HTMLElement) {
      const start = intro.getBoundingClientRect().top + view.scrollY;
      const height = copy.getBoundingClientRect().bottom + view.scrollY - start;
      const percent = readPercent(view.scrollY, start, height, view.innerHeight);
      read.textContent = `${percent}% read`;
      if (bar instanceof HTMLElement) bar.style.width = `${percent}%`;
    }
  };

  const schedule = () => {
    if (frame) return;
    frame = view.requestAnimationFrame(measure);
  };

  measure();
  view.addEventListener('scroll', schedule, { passive: true });
  view.addEventListener('resize', schedule);
}
