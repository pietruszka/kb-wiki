export type MermaidTheme = 'dark' | 'neutral';

export type MermaidEdgePalette = {
  line: string;
  key: string;
  keyGlow: string;
  yes: string;
  no: string;
};

type RoleStyle = Record<string, string>;

const FONT = 'Inter';

/**
 * Role colours from design/wiki.figcraft, nodes 410 (dark) and 1666 (light).
 * Opacities are the file's channel values, written as 8-digit hex so a classDef
 * stays one comma-separated token.
 */
const ROLE: Record<MermaidTheme, { plain: RoleStyle; key: RoleStyle; decision: RoleStyle; ok: RoleStyle; warn: RoleStyle }> = {
  dark: {
    plain: { fill: '#0C0E13', stroke: '#FFFFFF33', color: '#EDEFF4' },
    key: { fill: '#3DF5FF14', stroke: '#3DF5FF', color: '#3DF5FF' },
    decision: { fill: '#8B5CFF1F', stroke: '#8B5CFF', color: '#B9A4FF', 'stroke-dasharray': '4 3' },
    ok: { fill: '#4ADE9A14', stroke: '#4ADE9A80', color: '#4ADE9A' },
    warn: { fill: '#F5C45114', stroke: '#F5C45180', color: '#F5C451' },
  },
  neutral: {
    plain: { fill: '#FFFFFF', stroke: '#0B0D1238', color: '#0B0D12' },
    key: { fill: '#06B6D41A', stroke: '#0E7490', color: '#0E7490' },
    decision: { fill: '#7C3AED21', stroke: '#6D3FE0', color: '#6D3FE0', 'stroke-dasharray': '4 3' },
    ok: { fill: '#04785714', stroke: '#04785766', color: '#047857' },
    warn: { fill: '#A15C0714', stroke: '#A15C0766', color: '#A15C07' },
  },
};

function classDef(name: string, styles: RoleStyle): string {
  const body = Object.entries(styles)
    .map(([key, value]) => `${key}:${value}`)
    .join(',');
  return `classDef ${name} ${body}`;
}

/** classDef lines inserted into flowchart sources. Authors name these classes. */
export function flowchartRoleDefs(theme: MermaidTheme): string {
  const role = ROLE[theme];
  const plain = {
    ...role.plain,
    'stroke-width': '1px',
    'font-family': FONT,
    'font-size': '13px',
    'font-weight': '500',
  };
  return [
    classDef('default', plain),
    classDef('key', role.key),
    classDef('decision', role.decision),
    classDef('ok', role.ok),
    classDef('warn', role.warn),
    classDef('loop', role.warn),
  ].join('\n');
}

function isFlowchart(source: string): boolean {
  const line = source
    .split('\n')
    .map((entry) => entry.trim())
    .find((entry) => entry.length > 0 && !entry.startsWith('%%'));
  return line !== undefined && /^(?:flowchart|graph)\b/i.test(line);
}

/** Give a flowchart the role classes. Other diagrams are returned unchanged. */
export function withFlowchartRoles(source: string, theme: MermaidTheme): string {
  if (!isFlowchart(source)) return source;
  const lines = source.split('\n');
  const head = lines.findIndex((line) => {
    const trimmed = line.trim();
    return trimmed.length > 0 && !trimmed.startsWith('%%');
  });
  const defs = flowchartRoleDefs(theme);
  if (head < 0) return `${source}\n${defs}`;
  return [...lines.slice(0, head + 1), defs, ...lines.slice(head + 1)].join('\n');
}

/** Edge ids named in `class id loop`. Node ids in that statement are ignored later. */
export function loopEdgeIds(source: string): string[] {
  const ids: string[] = [];
  for (const line of source.split('\n')) {
    const match = line.trim().match(/^class\s+(\S+)\s+loop\s*$/);
    if (!match) continue;
    for (const id of match[1].split(',')) {
      const trimmed = id.trim();
      if (trimmed) ids.push(trimmed);
    }
  }
  return ids;
}

export function edgePalette(theme: MermaidTheme): MermaidEdgePalette {
  if (theme === 'dark') {
    return { line: '#8F97AA', key: '#3DF5FF', keyGlow: '#3DF5FFB3', yes: '#4ADE9A', no: '#F5C451' };
  }
  return { line: '#555D70', key: '#0E7490', keyGlow: '#3DF5FFB3', yes: '#047857', no: '#A15C07' };
}

export function themeVariables(theme: MermaidTheme): Record<string, string | number | boolean> {
  const role = ROLE[theme];
  const edge = edgePalette(theme).line;
  return {
    darkMode: theme === 'dark',
    background: theme === 'dark' ? '#090B10' : '#FFFFFF',
    fontFamily: `${FONT}, sans-serif`,
    fontSize: '13px',
    primaryColor: role.plain.fill,
    primaryTextColor: role.plain.color,
    primaryBorderColor: role.plain.stroke,
    mainBkg: role.plain.fill,
    nodeBkg: role.plain.fill,
    nodeBorder: role.plain.stroke,
    nodeTextColor: role.plain.color,
    textColor: role.plain.color,
    lineColor: edge,
    defaultLinkColor: edge,
    arrowheadColor: edge,
    edgeLabelBackground: 'transparent',
    clusterBkg: role.plain.fill,
    clusterBorder: role.plain.stroke,
    titleColor: role.plain.color,
    secondaryColor: role.plain.fill,
    tertiaryColor: role.plain.fill,
    radius: 8,
    strokeWidth: 1,
    useGradient: false,
    dropShadow: 'none',
  };
}

/** Styles that classDef cannot express cleanly: glow, edge type, and label font. */
export function themeCss(): string {
  return `
    .node.key rect,
    .node.key polygon,
    .node.key path,
    .node.key circle {
      filter: drop-shadow(0 0 18px #3DF5FF59) !important;
    }
    .edgeLabel span,
    span.edgeLabel,
    .edgeLabel p,
    .edgeLabel text,
    .edgeLabel tspan {
      font-family: "JetBrains Mono", ui-monospace, monospace !important;
      font-size: 10px !important;
      font-weight: 400 !important;
      line-height: 14px !important;
      background: transparent !important;
    }
    .edgeLabel rect,
    .labelBkg {
      fill: transparent !important;
      opacity: 1 !important;
      background: transparent !important;
    }
    .flowchart-link,
    .edgePaths path {
      fill: none;
      stroke-width: 1.25px;
    }
  `;
}
