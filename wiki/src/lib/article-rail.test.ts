import { expect, test } from 'vitest';
import { activeHeadingId, readPercent } from './article-rail';

test('the first heading stays current until the next one crosses the line', () => {
  const spots = [
    { id: 'when', top: 400 },
    { id: 'how', top: 900 },
    { id: 'sources', top: 1400 },
  ];
  expect(activeHeadingId(spots, 96)).toBe('when');
  expect(activeHeadingId([{ id: 'when', top: 40 }, { id: 'how', top: 800 }], 96)).toBe('when');
  expect(activeHeadingId([{ id: 'when', top: -200 }, { id: 'how', top: 80 }, { id: 'sources', top: 400 }], 96)).toBe(
    'how',
  );
  expect(activeHeadingId([], 96)).toBeNull();
});

test('read percent runs from the top of the article to the end of the viewport', () => {
  expect(readPercent(0, 0, 2000, 800)).toBe(0);
  expect(readPercent(600, 0, 2000, 800)).toBe(50);
  expect(readPercent(2000, 0, 2000, 800)).toBe(100);
  expect(readPercent(0, 100, 400, 800)).toBe(100);
});
