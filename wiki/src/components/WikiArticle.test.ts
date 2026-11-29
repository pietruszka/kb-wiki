import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, test } from 'vitest';
import WikiArticle from './WikiArticle.astro';
import type { Backlink } from '../lib/backlinks';
import { sitePath } from '../lib/paths';

const backlink: Backlink = {
  slug: 'backlink',
  title: 'Backlink',
  summary: 'Pages that link here.',
  type: 'concept',
  href: '/kb-wiki/backlink/',
};

async function article(props: Record<string, unknown>, slot = '<p>Compiled once.</p>'): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(WikiArticle, {
    props,
    slots: { default: slot },
  });
}

const baseProps = {
  slug: 'llm-wiki',
  type: 'concept',
  title: 'LLM wiki',
  summary: 'A page that stays.',
  tags: ['knowledge-base', 'llm'],
  sources: [{ title: 'A public overview', url: 'https://example.com/overview' }],
  updated: new Date('2026-11-25T00:00:00.000Z'),
  status: 'stable',
  backlinks: [backlink],
  neighbours: [
    { slug: 'backlink', title: 'Backlink', type: 'concept', href: '/kb-wiki/backlink/' },
  ],
};

test('a wiki page shows its type, metadata, body, and backlinks', async () => {
  const html = await article(baseProps);
  expect(html).toContain('data-testid="wiki.entry"');
  expect(html).toContain('data-type="concept"');
  expect(html).toContain('data-testid="wiki.title"');
  expect(html).toContain('LLM wiki');
  expect(html).toContain('data-testid="wiki.summary"');
  expect(html).toContain('A page that stays.');
  expect(html).toContain('data-testid="wiki.tags"');
  expect(html).toContain('#knowledge-base');
  expect(html).toContain('data-status="stable"');
  expect(html).toContain('datetime="2026-11-25"');
  expect(html).toContain('1 source');
  expect(html).toContain('data-testid="wiki.body"');
  expect(html).toContain('Compiled once.');
  expect(html).toContain('href="/kb-wiki/backlink/"');
  expect(html).toContain('data-testid="wiki.backlinks.link"');
  expect(html).toContain('Pages that link here.');
  expect(html).toContain('href="https://example.com/overview"');
  expect(html).toContain('example.com');
  expect(html).toContain('data-testid="page-type.badge"');
  expect(html).toContain('Concept');
  expect(html).toContain('data-testid="wiki.local"');
  expect(html).toContain('data-testid="wiki.local.link"');
  expect(html).toContain('data-slug="backlink"');
  expect(html).toContain('data-testid="wiki.local.open"');
  expect(html).toContain(`href="${sitePath('/graph')}"`);
  expect(html).toContain('data-pagefind-body');
  expect(html).toContain('data-pagefind-filter="type:concept"');
  expect(html).toContain('data-pagefind-meta="type:concept"');
  expect(html).toContain('data-pagefind-filter="status:stable"');
  expect(html).toContain('data-pagefind-meta="status:stable"');
  expect(html).toContain('data-pagefind-filter="tag:knowledge-base"');
  expect(html).toContain('data-pagefind-filter="tag:llm"');
  expect(html).toContain('data-pagefind-meta="tags:knowledge-base, llm"');
  const indexed = html.slice(html.indexOf('data-pagefind-body'), html.indexOf('data-testid="wiki.backlinks"'));
  expect(indexed).toContain('data-testid="wiki.body"');
  expect(indexed).toContain('Compiled once.');
  expect(indexed).not.toContain('data-testid="wiki.backlinks"');
  expect(indexed).not.toContain('Pages that link here.');
  expect(html).toContain('data-testid="wiki.backlinks"');
  expect(html).toMatch(/data-testid="wiki\.backlinks"[\s\S]*?data-pagefind-ignore="all"/);
  expect(html).toMatch(/data-testid="wiki\.local"[\s\S]*?data-pagefind-ignore="all"/);
  expect(html).toMatch(/data-testid="wiki\.sources"[\s\S]*?data-pagefind-ignore="all"/);
});

test('comparison, entity, and source pages keep their own type', async () => {
  for (const [type, label] of [
    ['comparison', 'Comparison'],
    ['entity', 'Entity'],
    ['source', 'Source'],
  ] as const) {
    const html = await article({ ...baseProps, type, backlinks: [], sources: [], tags: [] });
    expect(html).toContain(`data-type="${type}"`);
    expect(html).toContain(label);
  }
});

test('sources are citations and leave out fields the page does not have', async () => {
  const html = await article({
    ...baseProps,
    sources: [
      { title: 'A public overview', url: 'https://example.com/overview' },
      { title: 'Notes with no URL' },
    ],
  });
  expect(html).toContain('[1]');
  expect(html).toContain('[2]');
  expect(html).toContain('class="source-title"');
  expect(html).toContain('example.com · updated 2026-11-25');
  const second = html.slice(html.indexOf('[2]'));
  expect(second).toContain('Notes with no URL');
  expect(second).not.toContain('example.com');
  expect(second).toContain('updated 2026-11-25');
  expect(html).not.toContain('cited');
  expect(html).not.toContain('ingested');
});

test('the desktop article lists pages by type, the contents, and the rail in that order', async () => {
  const html = await article({
    ...baseProps,
    minutes: 2,
    headings: [
      { depth: 2, slug: 'what-the-build-checks', text: 'What the build checks' },
      { depth: 3, slug: 'a-nested-note', text: 'A nested note' },
    ],
    pages: [
      { slug: 'llm-wiki', title: 'LLM wiki', type: 'concept', href: '/kb-wiki/llm-wiki/' },
      { slug: 'backlink', title: 'Backlink', type: 'concept', href: '/kb-wiki/backlink/' },
      { slug: 'obsidian', title: 'Obsidian', type: 'entity', href: '/kb-wiki/obsidian/' },
      { slug: 'slip-box', title: 'Slip box', type: 'source', href: '/kb-wiki/slip-box/' },
    ],
  });
  expect(html).toContain('data-testid="wiki.sidebar"');
  expect(html).toContain('data-pagefind-ignore="all"');
  const sidebar = html.slice(html.indexOf('data-testid="wiki.sidebar"'), html.indexOf('data-testid="wiki.breadcrumb"'));
  expect(sidebar.indexOf('Backlink')).toBeLessThan(sidebar.indexOf('LLM wiki'));
  expect(sidebar.indexOf('Concept')).toBeLessThan(sidebar.indexOf('Entity'));
  expect(sidebar.indexOf('Entity')).toBeLessThan(sidebar.indexOf('Source'));
  expect(sidebar).toContain('href="/kb-wiki/obsidian/"');
  expect(sidebar).toContain('aria-current="page"');
  expect(sidebar).not.toContain('href="/kb-wiki/slip-box/" aria-current');
  expect(html).toContain(`href="${sitePath('/')}"`);
  expect(html).toContain(`href="${sitePath('/log')}"`);
  expect(html).toContain(`href="${sitePath('/tags')}"`);

  expect(html).toContain('href="#what-the-build-checks"');
  expect(html).toContain('What the build checks');
  expect(html).not.toContain('href="#a-nested-note"');
  expect(html).toContain('href="#wiki-sources-title"');
  expect(html).toContain('data-testid="wiki.toc"');
  expect(html).toContain('01');
  expect(html).toContain('2 min');
  expect(html).toContain('aria-current="location"');

  const bodyAt = html.indexOf('data-testid="wiki.body"');
  const sourcesAt = html.indexOf('data-testid="wiki.sources"');
  const tocAt = html.indexOf('data-testid="wiki.toc"');
  const backlinksAt = html.indexOf('data-testid="wiki.backlinks"');
  const graphAt = html.indexOf('data-testid="wiki.local"');
  expect(bodyAt).toBeLessThan(sourcesAt);
  expect(sourcesAt).toBeLessThan(tocAt);
  expect(tocAt).toBeLessThan(backlinksAt);
  expect(backlinksAt).toBeLessThan(graphAt);
  expect(html).toContain('data-testid="wiki.pager.prev"');
  expect(html).toContain('href="/kb-wiki/backlink/"');
  expect(html).not.toContain('data-testid="wiki.pager.next"');
});

test('a long backlink list keeps the rest behind the more control', async () => {
  const links = Array.from({ length: 6 }, (_, index) => ({
    slug: `page-${index}`,
    title: `Page ${index}`,
    summary: 'A longer summary that should be shortened on the rail for the card.',
    type: 'concept' as const,
    href: `/kb-wiki/page-${index}/`,
  }));
  const html = await article({ ...baseProps, backlinks: links, pages: [] });
  expect(html).toContain('data-testid="wiki.backlinks.more"');
  expect(html).toContain('+ 1 more backlinks');
  expect(html.match(/data-testid="wiki\.backlinks\.link"/g)).toHaveLength(6);
  expect(html).toContain('…A longer summary that should be shortened on…');
});

test('a page with no inbound links and no sources says so', async () => {
  const html = await article({ ...baseProps, backlinks: [], sources: [], tags: [], neighbours: [] });
  expect(html).toContain('data-testid="wiki.backlinks.empty"');
  expect(html).toContain('No pages link here yet.');
  expect(html).toContain('data-testid="wiki.local.empty"');
  expect(html).toContain('No linked pages yet.');
  expect(html).toContain('data-testid="wiki.sources.empty"');
  expect(html).toContain('No sources filed on this page.');
  expect(html).toContain('0 sources');
  expect(html).not.toContain('data-testid="wiki.tags"');
});
