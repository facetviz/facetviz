// Shared docs helpers (vendored, no CDN).
export { FacetViz, FacetTable, FacetCard, pivotData } from './lib/facetviz.js';

/** The theme for charts on this page: none of its own in light mode. */
export const pageTheme = () => document.documentElement.dataset.docsTheme === 'dark'
  ? { base: 'dark', backgroundColor: '#141926' }
  : undefined;

/** A config in the page's theme, unless it has its own. */
export function themed(cfg) {
  const theme = pageTheme();
  if (cfg.theme || !theme) return cfg;
  // A table takes its colours from the page; the charts in it need the theme.
  if (!Array.isArray(cfg.columns)) return { ...cfg, theme };
  const inCells = { ...theme, backgroundColor: 'transparent' };
  return {
    ...cfg,
    columns: cfg.columns.map((c) => (c.chart ? { ...c, chart: { ...c.chart, options: { theme: inCells, ...c.chart.options } } } : c)),
  };
}

/** Call `redraw` when the reader switches the page's theme. */
export const onPageTheme = (redraw) => document.addEventListener('docs-theme', redraw);

/** A chart that keeps to the page's theme. */
export function drawChart(FacetViz, el, cfg) {
  const chart = new FacetViz(el, themed(cfg));
  onPageTheme(() => chart.update({ theme: pageTheme() ?? 'light' }));
  return chart;
}

/** Render a config into an element in the page's theme, showing errors inline. */
export function renderChart(Constructor, el, cfg) {
  let drawn;
  const draw = () => {
    drawn?.destroy?.();
    drawn = undefined;
    el.innerHTML = '';
    drawn = new Constructor(el, themed(cfg));
  };
  onPageTheme(draw);
  try { draw(); }
  catch (e) { el.innerHTML = '<p style="color:#e5484d;font:13px/1.5 monospace">' + (e && e.message || e) + '</p>'; }
}

/** Pretty-print a config as readable JS source (unquoted keys, functions elided). */
export function pretty(obj) {
  return JSON.stringify(obj, (k, v) => (typeof v === 'function' ? '__FN__' : v), 2)
    .replace(/"([a-zA-Z_$][\w$]*)":/g, '$1:')
    .replace(/"__FN__"/g, '(e) => { /* … */ }');
}

/** The id of a heading in API.md, as GitHub makes it, so its links work in both places. */
export const headingId = (text) => text.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

/** Make a link to the playground open `cfg` there (via sessionStorage: no giant URLs). */
export function opensInPlayground(link, title, cfg) {
  link.addEventListener('click', () => {
    try { sessionStorage.setItem('facetviz:playground', JSON.stringify({ title, cfg })); } catch { /* storage is off */ }
  });
}

/** Highlight all <pre><code> in a root using the vendored highlight.js. */
export function highlight(root = document) {
  if (window.hljs) root.querySelectorAll('pre code').forEach((b) => window.hljs.highlightElement(b));
}

/** Mark the current page's top-nav link active + wire the mobile menu button. */
export function initChrome(page) {
  document.querySelectorAll('.topnav a').forEach((a) => a.classList.toggle('active', a.dataset.page === page));
  const side = document.getElementById('side');
  // A phone has no room for the page links in the bar: they go in the menu.
  const pages = document.querySelector('.topnav')?.cloneNode(true);
  if (side && pages) {
    pages.className = 'side-pages';
    side.prepend(pages);
  }
  const btn = document.getElementById('menuBtn');
  if (btn && side) btn.addEventListener('click', () => side.classList.toggle('open'));
}

/** Scrollspy: highlight the sidebar link for the section in view. */
export function scrollspy(sidebarSel = '#side') {
  const links = [...document.querySelectorAll(`${sidebarSel} a[href^="#"]`)];
  const targets = links.map((a) => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
  if (!targets.length) return;
  const spy = () => {
    let cur = targets[0];
    for (const t of targets) if (t.getBoundingClientRect().top <= 100) cur = t;
    links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + cur.id));
  };
  window.addEventListener('scroll', spy, { passive: true });
  spy();
}
