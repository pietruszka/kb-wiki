import { expect, test } from 'vitest';
import { flowchartRoleDefs, loopEdgeIds, withFlowchartRoles } from './mermaid-theme';

test('flowchart role defs name the classes an author can use', () => {
  const defs = flowchartRoleDefs('dark');
  for (const name of ['default', 'key', 'decision', 'ok', 'warn', 'loop']) {
    expect(defs).toContain(`classDef ${name} `);
  }
});

test('role classes are inserted after the flowchart line and skipped for other diagrams', () => {
  const source = 'flowchart TD\n  A[Rule] --> B[Prompt]\n';
  const next = withFlowchartRoles(source, 'neutral');
  expect(next.startsWith('flowchart TD\nclassDef default ')).toBe(true);
  expect(next).toContain('A[Rule] --> B[Prompt]');
  expect(withFlowchartRoles('sequenceDiagram\n  Alice->>Bob: hi\n', 'dark')).toBe(
    'sequenceDiagram\n  Alice->>Bob: hi\n',
  );
});

test('loopEdgeIds reads class statements and ignores other roles', () => {
  const source = ['flowchart TD', '  J loopBack@--> B', '  class loopBack loop', '  class D decision'].join('\n');
  expect(loopEdgeIds(source)).toEqual(['loopBack']);
});
