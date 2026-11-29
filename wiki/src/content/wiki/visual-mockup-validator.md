---
type: concept
title: Visual mockup validator
summary: A validator step that compares a built UI with a FigCraft mockup, from a screenshot or a browser MCP, where cheap deterministic checks surface candidate differences, a vision judge grades them against a severity rubric with evidence, and a fix loop of at most two rounds ends in a human review.
tags:
  - llm
  - coding-agents
  - prompting
  - testing
  - ui
sources:
  - title: Building effective agents (Anthropic)
    url: https://www.anthropic.com/engineering/building-effective-agents
  - title: Visual comparisons (Playwright docs)
    url: https://playwright.dev/docs/test-snapshots
  - title: PageAssertions, toHaveScreenshot (Playwright docs)
    url: https://playwright.dev/docs/api/class-pageassertions
  - title: pixelmatch README
    url: https://github.com/mapbox/pixelmatch
  - title: Threshold (Chromatic docs)
    url: https://www.chromatic.com/docs/threshold/
  - title: Match Levels and Regions (Applitools docs)
    url: https://applitools.com/docs/eyes/concepts/working-with-eyes/match-levels
  - title: Freeze animations (Percy docs on BrowserStack)
    url: https://www.browserstack.com/docs/percy/stabilize-screenshots/animations
  - title: Percy configuration options (BrowserStack docs)
    url: https://www.browserstack.com/docs/percy/references/config-options
  - title: Image Quality Assessment, From Error Visibility to Structural Similarity (Wang et al., 2004)
    url: https://www.cns.nyu.edu/pub/eero/wang03-reprint.pdf
  - title: skimage.metrics (scikit-image docs)
    url: https://scikit-image.org/docs/stable/api/skimage.metrics.html
  - title: Design2Code, benchmarking multimodal code generation (NAACL 2025)
    url: https://aclanthology.org/2025.naacl-long.199/
  - title: Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena (Zheng et al., 2023)
    url: https://arxiv.org/abs/2306.05685
  - title: Large Language Models Cannot Self-Correct Reasoning Yet (Huang et al., 2023)
    url: https://arxiv.org/abs/2310.01798
  - title: Vision limitations (Claude API docs)
    url: https://platform.claude.com/docs/en/build-with-claude/vision
  - title: Chrome DevTools MCP tool reference
    url: https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/tool-reference.md
  - title: Playwright MCP README
    url: https://github.com/microsoft/playwright-mcp
  - title: Window.getComputedStyle (MDN)
    url: https://developer.mozilla.org/en-US/docs/Web/API/Window/getComputedStyle
  - title: Variables REST API (Figma developer docs)
    url: https://developers.figma.com/docs/rest-api/variables/
updated: 2026-11-29
status: draft
---

A visual mockup validator is one step in a software-factory pipeline. It runs after the builder has produced a UI and after the code gates (lint, typecheck, unit tests, build) are green. It answers one question: does the thing that was built look like the mockup a human approved? It does not edit code. It reads two pictures, or one picture and a live page, and returns findings.

This page is about the special case where the reference is a mockup exported from FigCraft as a PNG and the build is captured either as a screenshot or live through a browser MCP. Claims about tools come from the docs listed under sources, read on 2026-11-29. Numbers marked as starting points are judgement, not vendor guidance. The page is a draft because the recommended thresholds and the loop cap have not been tried on real tickets.

## When it runs and what it needs

The validator belongs after the code gates and before the human review of the pull request. A broken build wastes a screenshot, and a human should see evidence, not raw output.

| Input | Why |
| --- | --- |
| Mockup PNG from FigCraft, with its viewport width and theme | The reference. One image is one viewport and one state |
| Spec and acceptance criteria | Wins over the mockup when the two disagree, and says which states exist |
| Design tokens (colours, spacing scale, type scale) as a small map | Lets colour and spacing be checked by name, not by eye |
| Build under test, as a screenshot file or a URL the browser MCP can open | The subject |
| Fixture data and a list of regions to ignore | Mockups use placeholder content, builds should too |

If there is no approved mockup, the step should skip and say so in the report. It must not invent a reference.

## Flow

```mermaid
flowchart TD
  A[Inputs: mockup PNG, spec, tokens, build] --> B[Normalize viewport, DPR, theme, fonts, motion, data]
  B --> C[Capture screenshot or browser MCP page]
  C --> D[Capture valid?]:::decision
  D -->|blank, error page, wrong size| E[Fail the capture, fix the setup, not the UI]:::warn
  D -->|valid| F[Cheap checks: diff image, region list, token and computed style reads]
  F --> G[Vision judge with checklist, side by side, diff, crops]:::key
  G --> H[Highest severity]:::decision
  H -->|none or minor| I[Pass with evidence for the human]:::ok
  H -->|blocker or major, round under 2| J[Findings go to the builder]:::warn
  J loopBack@--> B
  class loopBack loop
  H -->|blocker or major, cap reached, same finding back, or new blocker| K[Stop and escalate to the human]:::warn
```

Two things in the flow matter more than the rest. The capture is validated before anything is judged, because a login page or a 404 compared against a mockup produces confident nonsense. And the cheap checks run before the vision judge, so the judge gets pointers instead of searching a whole screen.

## Comparison approaches

No single method is enough. A pixel diff finds where, a vision judge decides whether it matters, and a computed-style read proves a value.

| Approach | Strength | Weakness | Use it for |
| --- | --- | --- | --- |
| Pixel diff (pixelmatch, Playwright `toHaveScreenshot`) | Exact, cheap, produces a diff image that shows where | Needs identical dimensions. Fonts, anti-aliasing, and OS rendering differences make noise. A mockup export is not a browser render, so it is noisy from the start | Producing a heat map and region list as a hint, not a verdict |
| Perceptual score (SSIM) | Compares local structure instead of raw pixel error (Wang et al.) | One mean number for the whole image. It says how much, not which element is wrong | A rough "is this even the same screen" gate |
| Vision LLM judge | Reads layout, hierarchy, and missing elements the way a reviewer does. Gives a reason in words | Coordinates and sizes are approximate, it can miss small items, and it can be fooled by a confident builder. It needs a rubric and evidence | Grading the candidate differences and the whole layout |
| DOM and computed-style checks (browser MCP) | Exact values: colour, font size, spacing, resolved design token. No vision needed | Does not see the mockup. Needs an expected value from the spec or the token map | Proving or disproving one suspected difference |
| Hybrid (recommended) | Each method covers the gap of another | More moving parts | The default for a factory step |

A few facts behind the table:

- Playwright uses pixelmatch under the hood. Its `threshold` (default 0.2) is the perceived colour difference per pixel, from 0 strict to 1 lax. `maxDiffPixels` and `maxDiffPixelRatio` cap how many pixels may differ. Playwright also warns that rendering varies by host OS, version, and headless mode, so a baseline is only reliable in the environment that made it.
- pixelmatch needs all three images, expected, actual, and diff, at the same dimensions. It detects and ignores anti-aliased pixels by default, can take an ignore mask, and has a `windowSize` option that counts the densest N by N square of changes. Scattered stray pixels from dithering rarely fill one square, while a real regression is usually compact.
- Chromatic documents the same trade. Its default `diffThreshold` is 0.063. Lower values flag noise, and a very high value such as 0.8 can hide positioning changes. Its advice is to pick the lowest threshold that filters expected noise.
- Applitools says pixel-to-pixel comparison is noisy and hard to read, and offers match levels instead: Strict, Layout (relative positions, ignores text and colour), Ignore Colors, and Dynamic. The useful idea for this validator is that the question changes per region, for example layout only for a list that holds changing data.
- Design2Code, a benchmark for building a page from a screenshot, scores both a global similarity (CLIP embeddings) and element-level block, text, position, and colour matches. Its authors note the global score gives no fine-grained breakdown, and that models mostly lag in recalling visual elements and getting the layout right. That is the argument for an element-by-element checklist.

The mockup-is-not-a-render problem is the main reason not to gate on a pixel diff. A mockup tool and a browser lay text out differently, and the mockup may use placeholder copy or a fixed width. Expect a baseline diff that is never zero.

## Browser MCP versus a screenshot file

Both can feed the same pipeline. Pick by what you need to prove.

| | Screenshot file | Browser MCP |
| --- | --- | --- |
| Determinism | High. The capture script fixes viewport, DPR, theme, and motion, and the artifact is kept | Lower. The agent drives the page and can leave it in a different state each round |
| Evidence | A file the human can open | Needs a screenshot call to produce one anyway |
| States | One per capture | Can click, hover, and fill, so it can reach a state before capturing |
| Exact values | None | Computed styles and script evaluation |
| Cost | A vision call per image | Tool schemas and page snapshots add context |

Chrome DevTools MCP has `take_screenshot`, `take_snapshot` (an accessibility-tree text snapshot), `get_css_styles` (computed values, with `var()` resolved to its token value), `evaluate_script`, `resize_page`, and `emulate` (viewport with device pixel ratio, colour scheme, reduced motion). Playwright MCP works from accessibility snapshots rather than pixels, and its own README says a CLI with skills is more token-efficient for coding agents, while the MCP suits long exploratory loops. `getComputedStyle` returns resolved values after the cascade, which is what a token check should read.

Recommendation: capture with a fixed script or fixed MCP calls, save the PNG, and use the MCP only for questions the picture cannot answer, such as "what is the computed colour of this button" or "does this state exist".

## Helping the agent see the differences

A model told to "compare these two" looks at the whole screen and reports what feels wrong. Give it structure instead.

1. **Match the conditions first.** Same viewport width, device pixel ratio, colour theme, and font loading as the mockup. Disable animations and hide the caret. Playwright disables animations by default in screenshots, and Percy freezes CSS animations and GIFs for the same reason. Wait for fonts and images before capture.
2. **Use fixture data.** Replace names, dates, and counts with the values in the mockup, or mask those regions. Playwright has `mask` and `stylePath`, and Percy has ignore regions. Masking a region means the validator says "not checked" for it. It should never say "passed".
3. **Give three images, not two.** The mockup, the build at the same size, and a diff or overlay with the changed regions boxed. Label each image in the prompt, and keep the order the same every time, because LLM judges are known to show position bias.
4. **Add crops.** Models read small text and fine spacing badly, and Anthropic vision docs say coordinate and size outputs are approximate. Crop the changed regions from both images at the same coordinates and pass them as pairs.
5. **Add an element checklist.** One row per element in the mockup: header, nav, title, each card, each button, each icon, footer. The judge fills a row for each, so it cannot skip one silently.
6. **Measure, do not guess.** When the judge suspects a spacing or colour error, read the computed value or token through the browser and quote it. Do not accept "looks 4px too tight" from a vision call.
7. **List what to ignore.** Anti-aliasing, sub-pixel offsets, font hinting, scrollbars, placeholder text, timestamps, and anything masked.

## Strictness: neither too strict nor too lax

Too strict means the loop chases noise, the builder rewrites correct code, and the human stops trusting the report. Too lax means a missing button passes with "looks consistent". Calibrate with a severity rubric and an evidence rule, not with a single number.

| Severity | Meaning | Examples | Action |
| --- | --- | --- | --- |
| Blocker | The screen is not the approved design | Missing or extra element, wrong order, broken or overlapping layout, clipped or overflowing text, wrong theme, an unreachable state the spec requires | Fix, loop |
| Major | Visible to the human reviewer at normal zoom | Wrong token colour, wrong type size or weight, spacing off by more than one step on the spacing scale, wrong alignment, wrong icon | Fix, loop |
| Minor | Visible only on close comparison | Spacing within one scale step, slightly different line height, small radius difference | Report, do not loop |
| Ignore | Rendering noise or declared variance | Anti-aliasing, sub-pixel offsets, font rasterization, placeholder data, masked regions | Do not report |
| Not covered | The mockup does not show it | Hover, focus, error, loading, other breakpoints | Say so, hand to the human. Never invent an expected look |

Rules that keep it honest:

- **Evidence per finding.** Each finding names the element, the region or crop, what the mockup shows, what the build shows, and a measured value when one is available. A finding without evidence is dropped.
- **Confidence per finding.** Low confidence items are reported to the human and are not sent back to the builder.
- **Token over eye.** A colour or spacing claim should be backed by the computed value or the token name, not a visual impression. The token map can live next to the mockup. Figma's own Variables REST API needs an Enterprise plan, so do not assume a tool can read tokens out of the design file.
- **Spec beats mockup.** If the spec and the mockup disagree, the validator reports the conflict and asks. It does not choose.
- **One viewport.** A mockup covers one viewport. Other widths are not judged against it.
- **Use thresholds as hints.** The pixel diff stays advisory. This matches a preference for sizes checked by eye over pixel assertions: the diff points a reviewer at a place, and a human or the rubric decides whether it matters. If a numeric gate is wanted anyway, start from a per-pixel threshold near 0.1 to 0.2 with anti-aliasing ignored, compare against a windowed count rather than total pixels, and tune on a known good build and a planted defect. These are starting points.
- **Test the validator.** Keep one known good build and one build with a planted difference. A validator that passes the planted build is too lax. One that fails the good build is too strict.

Two safeguards against a lazy pass: fail the step when the checklist is empty or the capture is blank, and do not show the judge the builder's own claims, because LLM judges also show verbosity and self-enhancement bias. Prefer a different model family than the builder when that is possible.

## Loop or not

Yes, with a small cap. Anthropic describes an evaluator-optimizer loop as a good fit when the criteria are clear and iteration gives measurable improvement, and says agents should get ground truth from the environment and use stopping conditions such as a maximum number of iterations. A visual validator has both: a mockup as the criterion and a rendered page as the ground truth. Research on self-correction found that language models asked to revise their own answers without outside feedback sometimes got worse, on reasoning tasks. The lesson here is that each round must feed the builder external evidence, a diff image and measured values, not just "look again".

Suggested policy:

| Rule | Value |
| --- | --- |
| Maximum fix rounds | 2 (so at most 3 captures). A starting point, tune it on real tickets |
| What goes back to the builder | Blockers and majors with evidence. Minors and low-confidence items go only to the human |
| What the validator may change | Nothing. The builder fixes, the validator only reports |
| Stop: success | No blocker or major left |
| Stop: cap | Still blockers or majors after the second fix round |
| Stop: oscillation | A finding that was fixed comes back, or the same finding survives two rounds |
| Stop: regression | A new blocker appears that the previous round did not have. Keep the better round and escalate |
| After any stop that is not success | Hand to the human with the last evidence, and stop the run |
| Human review | Always last. The validator reduces what the human has to look at. It does not replace the look |

Pass the previous round's finding list into the next validation, so the judge can say "fixed", "still present", or "new". That is how oscillation is detected without a score.

## Suggested validator prompt

Copy this as a starting point. Fill the placeholders. Keep the validator read-only.

````markdown
You are a visual validator. You compare a built UI with an approved mockup.
You never edit code. You only report.

Inputs:
- mockup.png: the approved design, viewport {WIDTH}px wide, theme {THEME}.
- build.png: the build, same viewport, DPR, theme.
- diff.png: the mockup and the build overlaid, changed regions boxed.
- crops/: pairs of crops (mockup, build) for each boxed region.
- spec: the ticket text and acceptance criteria.
- tokens: the colour, spacing, and type tokens, by name and value.
- ignore: regions and data that are placeholders or masked.
- previous_findings: findings from the last round, or an empty list.
Tools: you may read computed styles and evaluate scripts on the live page
at {URL}. Do not change the page.

Steps:
1. Check the capture. If build.png is blank, an error page, a login page, or a
   different size from the mockup, return status "invalid_capture" and stop.
2. List every element in the mockup: header, navigation, headings, text blocks,
   cards, buttons, icons, form fields, footer. Mark each as present, missing,
   or different in the build.
3. For each difference, decide the severity:
   - blocker: missing or extra element, wrong order, broken or overlapping
     layout, clipped or overflowing text, wrong theme, a required state missing.
   - major: wrong token colour, wrong type size or weight, spacing off by more
     than one step on the spacing scale, wrong alignment, wrong icon.
   - minor: visible only on close comparison.
   - ignore: anti-aliasing, sub-pixel offsets, font rendering, placeholder data,
     scrollbars, masked regions. Do not report these.
4. Back every finding with evidence: the element, the crop, what the mockup
   shows, what the build shows. For colour, spacing, and type, read the
   computed value and the token name, and quote them. Do not estimate pixels
   by eye.
5. Give a confidence from 0 to 1 for each finding. Below 0.6, mark it
   "for_human".
6. If the mockup does not show something the spec requires, such as hover or
   an error state, list it under not_covered. Do not invent how it should look.
7. If the spec and the mockup disagree, list it under conflicts. Do not choose.
8. Compare with previous_findings and mark each as fixed, still_present, or new.

Return only this JSON:

{
  "status": "pass | fail | invalid_capture",
  "checked_elements": [{"element": "", "result": "present | missing | different"}],
  "findings": [
    {
      "id": "",
      "severity": "blocker | major | minor",
      "element": "",
      "category": "layout | hierarchy | spacing | colour | typography | missing_element | state",
      "mockup": "",
      "build": "",
      "measured": {"property": "", "expected": "", "actual": ""},
      "evidence": "crop or region reference",
      "confidence": 0.0,
      "for_human": false,
      "change_since_last_round": "new | still_present | fixed"
    }
  ],
  "not_covered": [""],
  "conflicts": [""],
  "ignored": [""],
  "summary": ""
}

Rules: status is "fail" only when at least one blocker or major finding has
confidence 0.6 or more. Report nothing without evidence. Say "not checked" for
any masked region. Never say the UI looks good without the element list filled.
````

Run the findings through code, not through the judge. A small script should check that the JSON parses, that every finding has evidence, that `checked_elements` is not empty, and that the status agrees with the findings. That is the same idea as a behaviour test, applied to the validator output.

## Pitfalls

- Comparing against the wrong thing: a stale mockup, a different viewport, a different theme, or a page that has not finished loading.
- Treating a zero diff as proof. Masked regions, a blank page, and a screenshot of the wrong route all give low diff counts.
- Gating on a pixel threshold, then loosening it until the noise stops. That also hides real positioning changes.
- Letting the judge fix and judge in the same context. Keep the roles apart.
- Asking the model for pixel values. Read them from the browser.
- Judging states and breakpoints the mockup never showed.
- Letting the builder edit the mockup, the tokens, or the ignore list to make the check pass. Those inputs should be read-only to the builder.
- An unbounded loop. Every extra round costs a build, a capture, and a vision call, and can undo an earlier fix.
- Treating the report as the review. The human still looks at the evidence images.

## What is still open

The thresholds, the cap of two rounds, and the 0.6 confidence cut-off are starting points. They need a run on real tickets with a planted defect before this page can be marked stable. It is also not settled whether the capture is better done by a fixed script or by the agent through the browser MCP when a state needs interaction first.
