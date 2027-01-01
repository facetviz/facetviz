# Roadmap 2027

Written 2026-12-31. Starting point: v0.2.3.

**Goal for the year: release 1.0**, a version people can build on without
checking every upgrade. FacetViz already draws a wide range of charts. What it
lacks is reliability in edge cases, a settled API and cheap updates, so most of
the year goes there and new chart types come second.

| Quarter | Release | Theme | Done when |
|---|---|---|---|
| Q1 | 0.3 | Correct and tested | All CI is green; known wrong-output bugs are fixed |
| Q2 | 0.4 | A settled API | Every breaking change planned for 1.0 has shipped, with the old names deprecated |
| Q3 | 0.5 | Fast and small | Live updates don't rebuild the chart; the core bundle is smaller |
| Next | 1.0 | Release | A release candidate has run for 4 weeks with no breaking change |

Dates are targets. If a quarter runs over, new chart types are dropped first,
then the 1.0 date moves. The "done when" column doesn't change.

**Brought forward on 2027-01-01.** The work planned before 1.0 was done early, so
the release candidate comes next instead of in October. The old names from
before 0.4 therefore get less time than the two quarters planned below. They
keep working in 0.6.

## Where we are

| | Today |
|---|---|
| Unit tests | 572, all passing |
| Visual regression workflow | Failing on every recorded run since July: 22 of 49 screenshots differ |
| Performance job | Failing: 15 WebKit tests can't start, as CI installs only Chromium |
| Bundle, gzip | 116 KB everything; 63 KB core with no chart type; 66 KB core + line |
| Git tags | None |

## Q1: correct and tested (0.3)

**CI first**, so the fixes after it are protected.

- [x] Install WebKit in the performance job. ([#1](https://github.com/facetviz/facetviz/issues/1))
- [x] Review the 22 changed screenshots one by one: update the intended
      changes, fix the rest. Don't regenerate them all unseen. ([#2](https://github.com/facetviz/facetviz/issues/2))
- [x] Add screenshots for `treemap`, `map` and `decomp`, which have none. ([#3](https://github.com/facetviz/facetviz/issues/3))
- [x] Tag every release from now on. ([#4](https://github.com/facetviz/facetviz/issues/4))

**Then wrong or missing output.**

- [x] Horizontal (`inverted`) charts: waterfall throws; candlestick,
      histogram, bubble and range draw at invalid positions; annotations on
      bar charts too. ([#5](https://github.com/facetviz/facetviz/issues/5))
- [x] Bad data draws what it can: a sankey link that forms a cycle, an invalid
      date in a pivot, and a chart with no `series` all throw today. ([#6](https://github.com/facetviz/facetviz/issues/6))
- [x] Dates: `'2024-01-01'` shows as the day before west of UTC, in labels and
      in the calendar chart. ([#7](https://github.com/facetviz/facetviz/issues/7))
- [x] Number formats: a prefix such as `Rs` or `USD` breaks the format; small
      negatives show as `-0`. ([#8](https://github.com/facetviz/facetviz/issues/8))
- [x] State: Back stays after the data is replaced; Reset zoom shows for the
      user's own axis limits and erases them; hidden series are remembered by
      position, so new data hides the wrong one. ([#9](https://github.com/facetviz/facetviz/issues/9))
- [x] Stacks on two y axes no longer cover each other. ([#10](https://github.com/facetviz/facetviz/issues/10))
- [x] Legend items work from the keyboard and are announced as buttons. ([#11](https://github.com/facetviz/facetviz/issues/11))

## Q2: a settled API (0.4)

Breaking changes go together in one release, early enough to leave two
quarters of use before 1.0. Old names keep working, with a console warning,
until 1.0.

- [x] One way to do each thing: merge duplicate options (`colors`,
      `startOnZero` / `includeZero`, `min` / `range.start`), and one rule for
      naming on/off options. ([#12](https://github.com/facetviz/facetviz/issues/12))
- [x] Rename options that share a name but not a meaning: `chart.responsive`
      and root `responsive`; "canvas" for both the layout and the drawing
      surface. ([#13](https://github.com/facetviz/facetviz/issues/13))
- [x] Types: typed event callbacks, custom series types, and every public
      option type exported. ([#14](https://github.com/facetviz/facetviz/issues/14))
- [x] `update()` can clear an option; `setSize()` can be undone. ([#15](https://github.com/facetviz/facetviz/issues/15))
- [x] Make chart internals private; move `Renderer`, scales and `BaseSeries`
      to `facetviz/extend`, marked experimental. ([#16](https://github.com/facetviz/facetviz/issues/16))
- [x] Locale: month names, number separators and built-in words ("Reset zoom",
      "Back") can be set. They are fixed in English today. ([#17](https://github.com/facetviz/facetviz/issues/17))
- [x] A CI check that fails when the public API changes unintentionally. ([#18](https://github.com/facetviz/facetviz/issues/18))
- [x] Docs match the code: chart type lists and option defaults generated from
      source. `treemap`, `map`, `decomp` and `tick` are missing from
      `llms.txt`. ([#19](https://github.com/facetviz/facetviz/issues/19))
- [x] A migration guide for 0.2 → 0.4. ([#20](https://github.com/facetviz/facetviz/issues/20))

## Q3: fast and small (0.5)

Measure first: the performance tests time only the script, not layout or
paint, and have no timings for resizing, hovering or toggling the legend.

- [x] Extend the performance tests to cover those, and record a baseline. ([#21](https://github.com/facetviz/facetviz/issues/21))
- [x] Updates redraw only what changed. Today changing a title, adding a point
      or toggling a legend item rebuilds the whole chart and can replay its
      entry animation. ([#22](https://github.com/facetviz/facetviz/issues/22))
- [x] One set of event listeners per chart instead of several per point. ([#23](https://github.com/facetviz/facetviz/issues/23))
- [x] Keep text measurements between renders. ([#24](https://github.com/facetviz/facetviz/issues/24))
- [x] Split `chart.ts` (6,565 lines) by layout: polar, radar, small multiples,
      panes. This makes the next item possible. ([#25](https://github.com/facetviz/facetviz/issues/25))
- [x] Load layouts and validation only when used. Target: core under 48.5 KB
      gzip. A trial changed it from 45: the rest is zoom, large data,
      annotations and axes, which most charts count on. ([#26](https://github.com/facetviz/facetviz/issues/26))
- [x] Respect `prefers-reduced-motion` in chart animations, as cards do. ([#27](https://github.com/facetviz/facetviz/issues/27))

**New chart types**, one at a time, each with docs, an example and a
screenshot test:

- [x] Path and polygon (connected scatter, custom shapes) ([#28](https://github.com/facetviz/facetviz/issues/28))
- [x] Bump chart ([#29](https://github.com/facetviz/facetviz/issues/29))
- [x] Waffle ([#30](https://github.com/facetviz/facetviz/issues/30))

## Next: 1.0

- [ ] Remove the names deprecated in 0.4. ([#31](https://github.com/facetviz/facetviz/issues/31))
- [x] Accessibility pass with a real screen reader: tooltips announced, and a
      data table alternative for charts drawn on canvas. ([#32](https://github.com/facetviz/facetviz/issues/32))
- [x] Website: works on phones, dark mode everywhere, link previews. ([#33](https://github.com/facetviz/facetviz/issues/33))
- [x] `CONTRIBUTING.md` and issue templates. ([#34](https://github.com/facetviz/facetviz/issues/34))
- [ ] Accessibility pass with NVDA on Windows. ([#130](https://github.com/facetviz/facetviz/issues/130))
- [ ] 1.0 release candidate once #31 is in, 1.0 four weeks after the last breaking
      change. ([#35](https://github.com/facetviz/facetviz/issues/35))

## Not planned for 2027

Each is reasonable, but would delay 1.0. Open an issue if you need one.

- React, Vue or Svelte wrappers. First to be reconsidered after 1.0. ([#36](https://github.com/facetviz/facetviz/issues/36))
- WebGL rendering. Canvas already handles 100k+ points. ([#37](https://github.com/facetviz/facetviz/issues/37))
- A virtualized table. Pagination covers large tables. ([#38](https://github.com/facetviz/facetviz/issues/38))
- Rendering without a browser (server side). ([#39](https://github.com/facetviz/facetviz/issues/39))
- Right-to-left layout. ([#40](https://github.com/facetviz/facetviz/issues/40))
- Hex maps. ([#41](https://github.com/facetviz/facetviz/issues/41))

## Keeping it current

Review this file at the end of each quarter: tick what shipped, move what
didn't, and record the reason. Released changes go in
[CHANGELOG.md](CHANGELOG.md).
