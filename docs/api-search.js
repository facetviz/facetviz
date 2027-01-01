// The search of the API reference: options by name, sections by title, then
// the places that only mention what is typed.
import { headingId } from './site.js';

const LIMIT = 12;
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();

/**
 * What can be found under `root`, the reference as HTML, in its order. Each
 * option of a table gets an id, such as `axisoptions.min`, so it can be linked to.
 */
export function buildIndex(root) {
  const entries = [];
  let section;
  for (const el of root.querySelectorAll('h2, h3, h4, p, li, pre, tr')) {
    if (/^H[234]$/.test(el.tagName)) {
      el.id ||= headingId(el.textContent);
      section = text(el);
      entries.push({ kind: 'section', name: section, section: '', about: '', el });
      continue;
    }
    if (!section) continue;
    const cells = el.tagName === 'TR' ? [...el.querySelectorAll('td')] : [];
    const names = cells[0] ? [...cells[0].querySelectorAll('code')] : [];
    for (const code of names) {
      const name = text(code);
      const base = `${headingId(section)}.${name.replace(/[^\w.-]/g, '')}`;
      let id = base;
      for (let n = 2; entries.some((e) => e.el.id === id); n++) id = `${base}-${n}`;
      code.id = id;
      entries.push({ kind: 'option', name, section, about: text(cells.at(-1)), el: code });
    }
    entries.push({ kind: 'text', name: text(el), section, about: '', el });
  }
  return entries;
}

/** The entries that fit `query`, best first. `axis min` and `yAxis.min` find `min` of the axes first. */
export function search(entries, query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const words = q.split(/[\s.]+/).filter(Boolean).map((w) => w.replace(/^[xy]axis$/, 'axis'));
  const last = words.pop() ?? '';
  const mentioned = new Set();
  const found = [];
  entries.forEach((entry, at) => {
    const name = entry.name.toLowerCase();
    if (entry.kind === 'text') {
      // One for each section, where it is said first.
      if (name.includes(q) && !mentioned.has(entry.section)) {
        mentioned.add(entry.section);
        found.push({ entry, rank: 6, at });
      }
      return;
    }
    // `chart.update(options)` is found as `update` too.
    const own = name.replace(/\(.*$/, '').split('.').pop();
    const place = `${entry.section} ${name}`.toLowerCase();
    const placed = words.length > 0 && words.every((w) => place.includes(w));
    const rank = name === q ? 0
      : own === q ? 0.5
      : own === last && placed ? 1
        : name.startsWith(q) || own.startsWith(q) ? 2
          : name.includes(q) ? 3
            : last && own.startsWith(last) && placed ? 4
              : own === last && words.length ? 5
                : undefined;
    if (rank !== undefined) found.push({ entry, rank, at });
  });
  found.sort((a, b) => a.rank - b.rank || (a.rank === 2 ? a.entry.name.length - b.entry.name.length : 0) || a.at - b.at);
  // A section already found by name or option needs no mention.
  const shown = new Set(found.filter((f) => f.rank < 6).map((f) => f.entry.section || f.entry.name));
  return found.filter((f) => f.rank < 6 || !shown.has(f.entry.section)).slice(0, LIMIT).map((f) => f.entry);
}

/** Scroll to an entry's element, mark its row and put the keyboard there. */
export function goTo(el) {
  document.querySelectorAll('.api-found').forEach((old) => old.classList.remove('api-found'));
  (el.closest('tr') ?? el).classList.add('api-found');
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ behavior: 'instant', block: 'start' });
}

/** Make `input` and `list` search `entries`. */
export function mountSearch(input, list, status, entries) {
  let results = [];
  let active = -1;

  const mark = (next) => {
    active = next;
    [...list.children].forEach((item, i) => item.setAttribute('aria-selected', String(i === active)));
    if (active >= 0) {
      input.setAttribute('aria-activedescendant', list.children[active].id);
      list.children[active].scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };
  const show = (open) => {
    list.hidden = !open || !results.length;
    input.setAttribute('aria-expanded', String(!list.hidden));
    if (list.hidden) mark(-1);
  };
  const choose = (entry) => {
    show(false);
    if (entry.el.id) history.pushState(null, '', `#${entry.el.id}`);
    goTo(entry.el);
  };
  const run = () => {
    results = search(entries, input.value);
    list.replaceChildren(...results.map((entry, i) => {
      const item = document.createElement('li');
      item.id = `api-result-${i}`;
      item.role = 'option';
      const name = document.createElement(entry.kind === 'option' ? 'code' : 'strong');
      name.textContent = entry.kind === 'text' ? entry.section : entry.name;
      const place = document.createElement('span');
      place.textContent = entry.kind === 'option' ? entry.section : entry.kind === 'section' ? 'Section' : `Mentions “${input.value.trim()}”`;
      const about = document.createElement('small');
      about.textContent = entry.about;
      item.append(name, ' ', place, ' ', about);
      // Before the field loses the focus, which closes the list.
      item.addEventListener('mousedown', (e) => e.preventDefault());
      item.addEventListener('click', () => choose(entry));
      return item;
    }));
    show(true);
    if (results.length) mark(0);
    status.textContent = !input.value.trim() ? ''
      : results.length ? `${results.length === LIMIT ? `First ${LIMIT}` : results.length} ${results.length === 1 ? 'result' : 'results'}`
        : 'Nothing found';
  };

  input.addEventListener('input', run);
  input.addEventListener('focus', () => { if (input.value.trim()) run(); });
  input.addEventListener('blur', () => show(false));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); show(false); }
    else if (e.key === 'Enter' && !list.hidden && results[active]) { e.preventDefault(); choose(results[active]); }
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && results.length) {
      e.preventDefault();
      if (list.hidden) { show(true); mark(0); return; }
      mark((active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    input.focus();
    input.select();
  });
}
