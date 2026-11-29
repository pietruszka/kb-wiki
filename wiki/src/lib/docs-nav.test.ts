import { fileURLToPath } from 'node:url';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { expect, test } from 'vitest';
import { articleRemarkPlugins, articleRehypePlugins } from './article-markdown';
import {
  adjacentPages,
  articleToc,
  docsGroups,
  railExcerpt,
  readingMinutes,
  visibleBacklinks,
  type DocsPage,
} from './docs-nav';

const pages: DocsPage[] = [
  { slug: 'llm-wiki', title: 'LLM wiki', type: 'concept', href: '/kb-wiki/llm-wiki/' },
  { slug: 'backlink', title: 'Backlink', type: 'concept', href: '/kb-wiki/backlink/' },
  { slug: 'obsidian', title: 'Obsidian', type: 'entity', href: '/kb-wiki/obsidian/' },
  { slug: 'slip-box', title: 'Slip box', type: 'source', href: '/kb-wiki/slip-box/' },
  {
    slug: 'retrieval-vs-compiled-wiki',
    title: 'Retrieval versus a compiled wiki',
    type: 'comparison',
    href: '/kb-wiki/retrieval-vs-compiled-wiki/',
  },
];

test('pages group by type, in type order, and titles sort inside a group', () => {
  expect(docsGroups(pages).map((group) => [group.type, group.pages.map((page) => page.slug)])).toEqual([
    ['concept', ['backlink', 'llm-wiki']],
    ['comparison', ['retrieval-vs-compiled-wiki']],
    ['entity', ['obsidian']],
    ['source', ['slip-box']],
  ]);
});

test('an empty type is left out of the sidebar', () => {
  expect(docsGroups(pages.filter((page) => page.type !== 'source')).map((group) => group.type)).toEqual([
    'concept',
    'comparison',
    'entity',
  ]);
});

test('adjacent pages stay inside the same type', () => {
  expect(adjacentPages(pages, 'llm-wiki')).toMatchObject({
    previous: { slug: 'backlink' },
    next: undefined,
  });
  expect(adjacentPages(pages, 'obsidian')).toEqual({});
  expect(adjacentPages(pages, 'missing')).toEqual({});
});

test('the contents list is the level-2 headings, then Sources', () => {
  expect(
    articleToc([
      { depth: 2, slug: 'retrieval', text: 'Retrieval' },
      { depth: 3, slug: 'chunks', text: 'Chunks' },
      { depth: 2, slug: 'a-compiled-page', text: '  A compiled page ' },
    ]),
  ).toEqual([
    { id: 'retrieval', text: 'Retrieval', index: '01' },
    { id: 'a-compiled-page', text: 'A compiled page', index: '02' },
    { id: 'wiki-sources-title', text: 'Sources', index: '03' },
  ]);
});

test('contents ids match the heading ids the article renders', async () => {
  const fixtureDir = fileURLToPath(new URL('../fixtures/wiki', import.meta.url));
  const processor = await createMarkdownProcessor({
    syntaxHighlight: false,
    gfm: true,
    smartypants: true,
    remarkPlugins: articleRemarkPlugins(fixtureDir, '/kb-wiki'),
    rehypePlugins: articleRehypePlugins(fixtureDir),
  });
  const markdown = ['## Retrieval', '', 'Chunks.', '', '## A compiled page', '', 'Stays.', ''].join('\n');
  const { code, metadata } = await processor.render(markdown, {
    fileURL: new URL('headings.md', import.meta.url),
  });
  const toc = articleToc(metadata.headings);
  expect(toc.map((item) => item.id)).toEqual(['retrieval', 'a-compiled-page', 'wiki-sources-title']);
  expect(code).toContain('id="retrieval"');
  expect(code).toContain('id="a-compiled-page"');
});

test('reading time rounds a short page up to a minute', () => {
  expect(readingMinutes('')).toBe(1);
  expect(readingMinutes('one two three')).toBe(1);
  expect(readingMinutes(Array.from({ length: 250 }, () => 'word').join(' '))).toBe(1);
  expect(readingMinutes(Array.from({ length: 300 }, () => 'word').join(' '))).toBe(2);
});

test('a rail excerpt keeps a short summary and trims a long one on a word', () => {
  expect(railExcerpt('A short line.')).toBe('A short line.');
  expect(railExcerpt('label fifty to one hundred cases before trusting a judge with a rubric')).toBe(
    '…label fifty to one hundred cases before…',
  );
});

test('the rail shows five backlinks and folds the rest', () => {
  const links = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  expect(visibleBacklinks(links)).toEqual({
    shown: ['a', 'b', 'c', 'd', 'e'],
    rest: ['f', 'g'],
  });
  expect(visibleBacklinks(['only'])).toEqual({ shown: ['only'], rest: [] });
});
