# kb-wiki mockups

FigCraft source: `wiki.figcraft`. It is edited only through FigCraft itself (the MCP, or `figcraft-cli run` command scripts); no generator scripts live in the repo. PNGs are in `png/`.

## Decisions (Piotr, 2026-11-25)

1. **Grid and scanlines on every page.** This includes reading pages: concept, mobile concept, log, and the search backdrop.
   - Spec: 56 px grid at `#FFFFFF09` and a 1 px every 4 px scanline at `#FFFFFF06`.
   - A 70% bg veil fades them behind the 620 px reading column (body 17/29, `#C9CED9`, 12.7:1).
   - Glow is for state only: focus, selection, live data.
2. **Dark and light themes both ship at launch.**
   - Light keeps the crisp grid, drawn in ink `#0B0D12` at 5% for the grid and 2% for scanlines.
   - Light text and accents:

     | Role | Value | Contrast on `#F5F7FA` |
     |---|---|---|
     | bg | `#F5F7FA` | |
     | text | `#0B0D12` | 18.1:1 |
     | body | `#2A3040` | 12.3:1 |
     | muted | `#555D70` | 6.1:1 |
     | accent text | `#0E7490` | 5.0:1 |
     | violet | `#6D3FE0` | 5.7:1 |
     | ok | `#047857` | |
     | warn | `#A15C07` | |
     | err | `#C0263C` | |

   - `#06B6D4` and `#7C3AED` are used only as tints, fills and glow.
   - All body text meets WCAG AA or better. The light tokens sit next to the dark ones in frame 07.
3. **Graph layout is computed at build time.**
   - `d3-force` runs at build (400 ticks, seed 42) and writes positions into `graph.json`.
   - The client canvas island only pans, zooms and highlights; it runs no physics. Frame 03 is annotated with this.
   - Below 768 px the map becomes a list view (frame 10): clusters ordered by link count, from the same `graph.json`.
4. **Only two page-type accents.**
   - Concepts are cyan (◆) and comparisons are violet (⇄).
   - Entities (●) and sources (▤, dashed outline) stay neutral and are told apart by glyph.
   - This applies everywhere: cards, catalog, graph, local graph, search, log chips and the mobile list.

## Frames

| # | Frame | PNG |
|---|---|---|
| 01 | Home / index: hero, SYS.STATUS HUD, log ticker, recent pages, catalog, pipeline | png/01-home-index.png |
| 02 | Concept page "LLM-as-judge": docs sidebar, 620 px article with veil, Mermaid, TOC, backlinks, local graph | png/02-concept-page.png |
| 03 | Knowledge graph: build-time layout annotation, filters, selected-node panel, minimap | png/03-knowledge-graph.png |
| 04 | Search with the ⌘K palette (Pagefind, client-side) | png/04-search-palette.png |
| 05 | log.md timeline: INGEST/QUERY/LINT entries and a raw log terminal | png/05-log-timeline.png |
| 06 | Mobile concept page, 390 wide (@2x) | png/06-mobile-concept@2x.png |
| 07 | Design tokens: dark and light colour, type, glow, page types, backdrop/HUD, light theme | png/07-design-tokens.png |
| 08 | Home / index, light | png/08-home-light.png |
| 09 | Concept page, light | png/09-concept-light.png |
| 10 | Mobile graph list view (< 768 px, @2x) | png/10-mobile-graph-list@2x.png |
| 11 | Mobile concept page, light (@2x) | png/11-mobile-concept-light@2x.png |
| 12 | Mermaid sequenceDiagram "How an ingest runs", desktop dark (@2x) | png/12-sequence-diagram@2x.png |
| 13 | Mermaid sequenceDiagram, desktop light (@2x) | png/13-sequence-diagram-light@2x.png |
| 14 | Mobile sequenceDiagram in the article, natural size, scrolls sideways (@2x) | png/14-mobile-sequence@2x.png |
| 15 | Mobile sequenceDiagram, light (@2x) | png/15-mobile-sequence-light@2x.png |
| 16 | Mobile sequenceDiagram, full-screen expand view fitted to width (@2x) | png/16-mobile-sequence-expand@2x.png |
| 17 | Mobile sequenceDiagram expand view, light (@2x) | png/17-mobile-sequence-expand-light@2x.png |
| 18 | Mermaid stateDiagram-v2 "Page lifecycle", desktop dark (@2x) | png/18-state-diagram@2x.png |
| 19 | Mermaid stateDiagram-v2, desktop light (@2x) | png/19-state-diagram-light@2x.png |
| 20 | Mobile stateDiagram-v2 in the article (@2x) | png/20-mobile-state@2x.png |
| 21 | Mobile stateDiagram-v2, light (@2x) | png/21-mobile-state-light@2x.png |
| 22 | Mobile stateDiagram-v2 expand view (@2x) | png/22-mobile-state-expand@2x.png |
| 23 | Mobile stateDiagram-v2 expand view, light (@2x) | png/23-mobile-state-expand-light@2x.png |
| 24 | Mermaid mindmap "What this area covers" (llm-evals), desktop dark (@2x) | png/24-mindmap@2x.png |
| 25 | Mermaid mindmap, desktop light (@2x) | png/25-mindmap-light@2x.png |
| 26 | Mobile mindmap in the article (@2x) | png/26-mobile-mindmap@2x.png |
| 27 | Mobile mindmap, light (@2x) | png/27-mobile-mindmap-light@2x.png |
| 28 | Mobile mindmap expand view (@2x) | png/28-mobile-mindmap-expand@2x.png |
| 29 | Mobile mindmap expand view, light (@2x) | png/29-mobile-mindmap-expand-light@2x.png |
| 30 | List · vertical (numbered steps with connector), desktop dark (@2x) | png/30-list-vertical@2x.png |
| 31 | List · vertical, desktop light (@2x) | png/31-list-vertical-light@2x.png |
| 32 | Mobile list · vertical, fits the width (@2x) | png/32-mobile-list-vertical@2x.png |
| 33 | Mobile list · vertical, light (@2x) | png/33-mobile-list-vertical-light@2x.png |
| 34 | List · timeline (rail with done, current and pending steps), desktop dark (@2x) | png/34-list-timeline@2x.png |
| 35 | List · timeline, desktop light (@2x) | png/35-list-timeline-light@2x.png |
| 36 | Mobile list · timeline (@2x) | png/36-mobile-list-timeline@2x.png |
| 37 | Mobile list · timeline, light (@2x) | png/37-mobile-list-timeline-light@2x.png |
| 38 | List · stacked (cards with tag chips and accent bars), desktop dark (@2x) | png/38-list-stacked@2x.png |
| 39 | List · stacked, desktop light (@2x) | png/39-list-stacked-light@2x.png |
| 40 | Mobile list · stacked (@2x) | png/40-mobile-list-stacked@2x.png |
| 41 | Mobile list · stacked, light (@2x) | png/41-mobile-list-stacked-light@2x.png |

## Mermaid chart types (frames 12–29)

Every chart type reuses the flowchart panel from frames 02, 06, 09 and 11 and the styling shipped in PR #15. Frames 12–29 sit below the light frames on the page (y ≥ 6400).

- **Shared panel.**
  - Desktop: 620 px panel, radius 6, a 36 px head reading `MERMAID · <type> · rendered at build`, with `[ source ]  [ expand ]` on the right.
  - Mobile: radius 8, a 30 px head reading `MERMAID · <type>`, with `[ expand ]` only.
  - Node labels use Inter Medium 13. Edge and guard labels use JetBrains Mono 10. Edges are 1.25 px with chevron heads. Dashed edges use a 4/4 dash with a solid head.
- **Role classes** follow the flowchart: neutral, `key` (cyan with glow), `decision` (violet, pill, 4/3 dashed), `ok` (green), `warn` (amber) and `loop` (amber, dashed). Sources keep the dashed neutral outline from decision 4.
- **sequenceDiagram.**
  - Participant boxes use the role classes. Lifelines are dashed 3/4 at 18–20% ink.
  - Activation bars are 10 px. The agent's bar is cyan-tinted; others are neutral.
  - Messages: solid = call, dashed = reply. Message text is Inter 12, in the role colour.
  - `loop` blocks are amber dashed. `alt` blocks are amber solid, with an amber dashed `else` rule; the `else` tab is green.
  - Block tabs and notes are opaque, so lifelines never run through their text.
  - Actor boxes are not repeated at the bottom (`mirrorActors: false`).
- **stateDiagram-v2.**
  - Start marker: a filled 14 px dot. End marker: a ring with a dot.
  - States are rounded (radius 8, or 6 on mobile).
  - Guards are written in `[brackets]` on the transition.
  - The composite state (`Review`) has a cyan outline at 55%, a 3% fill and a title rule. It holds its own start and end.
  - Loops back (`revise`, `re-ingest`) are amber dashed.
- **mindmap.**
  - The root is a cyan `key` pill in Space Grotesk SemiBold 15.
  - Each branch takes one role colour (decision, ok, warn, neutral) for its node, its curves and its leaves' underlines.
  - Leaves are plain text with a 1.25 px underline, as in Mermaid's default mindmap shape.
- **Labels.** No label sits on a line. Chart layouts keep labels clear of lifelines and edges, and edge labels have no background box.
- **Mobile behaviour (as shipped in PR #15).**
  - In the article, a chart keeps its natural size and scrolls sideways. A 48 px fade at the right edge, a scroll track and the hint `swipe to scroll · [ expand ] to fit and zoom` show that there is more.
  - `[ expand ]` opens the full-screen view, fitted to the width (58% for a 620 px chart): `[ close ]` in the bar, `− fit +` controls, and a gesture hint (pinch or double-tap to zoom, drag to pan, esc or back closes).
  - The full-screen view uses the plain chart background with no grid, matching the shipped dialog.

## Vertical list diagrams (frames 30–41)

Three options for a one-column vertical list, for review side by side. Frames 30–41 sit below the Mermaid chart frames (y ≥ 9734).

- **Not a native Mermaid chart.** Mermaid has no list chart. A list would ship either as a `flowchart TD` with these styles, or as a small Markdown block that we render ourselves at build time.
- **Shared panel.** The same panel as the Mermaid charts. The head reads `LIST · <option> · rendered at build` with `[ source ]  [ expand ]` on desktop, and `LIST · <option>` with `[ expand ]` on mobile. Titles use Inter Medium 13 and descriptions Inter Regular 12, in the message colour.
- **A · vertical.** Numbered steps (`01`–`04` in accent JetBrains Mono 11) in neutral boxes, joined by 1.25 px edges with chevron heads, as in the flowchart.
- **B · timeline.** A rail with one dot per step:
  - Done steps have a filled muted dot and a solid rail.
  - The current step has a cyan ring with a glow, a cyan title and a `current` chip, and the rail leading to it is cyan.
  - Pending steps have a hollow dot, muted text, a dashed `pending` chip and a dashed 3/4 rail.
- **C · stacked.** Cards with a 3 px left accent bar and a tag chip on the right, both in the tag's role colour: `judging` violet (decision), `datasets` green (ok) and `harness` amber (warn), the same branch colours as the mindmap.
- **Mobile.** A list has one column, so it fits the 348 px panel. There is no sideways scroll, no fade and no scroll hint, and no separate expand frame.

## Components

| Component | Id |
|---|---|
| `bg/hud-backdrop` | 8 |
| `bg/hud-backdrop-light` | 1177 |
| `bg/hud-field` (full-height grid and scanlines) | 1161 |
| `bg/hud-field-light` | 1169 |
| `nav/topbar` | 339 |
| `nav/topbar-light` | 1256 |
