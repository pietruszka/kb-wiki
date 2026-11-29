import type { PageType } from './page-types';

export type DocsPage = {
  slug: string;
  title: string;
  type: PageType;
  href: string;
};

export type DocsGroup = {
  type: PageType;
  pages: DocsPage[];
};

export type TocItem = {
  id: string;
  text: string;
  index: string;
};

const TYPE_ORDER: readonly PageType[] = ['concept', 'comparison', 'entity', 'source'];

/** How many backlinks the rail shows before the rest fold away. */
export const RAIL_BACKLINK_LIMIT = 5;

/** Pages grouped by frontmatter type, each group in title order. Empty types are left out. */
export function docsGroups(pages: readonly DocsPage[]): DocsGroup[] {
  return TYPE_ORDER.map((type) => ({
    type,
    pages: pages
      .filter((page) => page.type === type)
      .sort((a, b) => a.title.localeCompare(b.title, 'en') || a.slug.localeCompare(b.slug, 'en')),
  })).filter((group) => group.pages.length > 0);
}

/** Previous and next page in the same type, in the sidebar's title order. */
export function adjacentPages(
  pages: readonly DocsPage[],
  slug: string,
): { previous?: DocsPage; next?: DocsPage } {
  const current = pages.find((page) => page.slug === slug);
  if (!current) return {};
  const group = docsGroups(pages).find((item) => item.type === current.type);
  if (!group) return {};
  const index = group.pages.findIndex((page) => page.slug === slug);
  return {
    previous: group.pages[index - 1],
    next: group.pages[index + 1],
  };
}

/** Level-2 headings, then Sources. Indexes are 01, 02, … in that order. */
export function articleToc(headings: readonly { depth: number; slug: string; text: string }[]): TocItem[] {
  const items = headings
    .filter((heading) => heading.depth === 2 && heading.slug && heading.text.trim())
    .map((heading) => ({ id: heading.slug, text: heading.text.trim() }));
  items.push({ id: 'wiki-sources-title', text: 'Sources' });
  return items.map((item, index) => ({
    ...item,
    index: String(index + 1).padStart(2, '0'),
  }));
}

/** About 200 words a minute, and never zero once a page has any words. */
export function readingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) return 1;
  return Math.max(1, Math.round(words / 200));
}

/** A short second line for a rail card. Longer text keeps a whole word and an ellipsis. */
export function railExcerpt(summary: string, max = 48): string {
  const clean = summary.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const sliced = clean.slice(0, max);
  const word = sliced.replace(/\s+\S*$/, '').trimEnd();
  return `…${word || sliced.trimEnd()}…`;
}

export function visibleBacklinks<T>(links: readonly T[], limit = RAIL_BACKLINK_LIMIT): { shown: T[]; rest: T[] } {
  return {
    shown: links.slice(0, limit),
    rest: links.slice(limit),
  };
}
