// The links at the foot of every page, to what its menu has no room for.
(function () {
  const REPOSITORY = "https://github.com/facetviz/facetviz";
  const LINKS = [
    ["Guide", "./"],
    // GitHub shows these two formatted.
    ["Changelog", `${REPOSITORY}/blob/main/CHANGELOG.md`],
    ["Migration guide", `${REPOSITORY}/blob/main/docs/MIGRATION.md`],
    ["Canvas parts", "./canvas.html"],
    ["Guide for coding agents (llms.txt)", "./llms.txt"],
  ];

  // Here, as not every page has style.css.
  const style = document.createElement("style");
  style.textContent = `
    .site-footer { position: relative; flex: none; padding: 10px 16px; border-top: 1px solid var(--border); background: var(--panel); }
    .site-footer nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 20px; }
    .site-footer a { color: var(--muted); font: 13px/1.8 var(--sans); text-decoration: none; }
    .site-footer a:hover { color: var(--text); text-decoration: underline; }
  `;

  const footer = document.createElement("footer");
  footer.className = "site-footer";
  const nav = document.createElement("nav");
  nav.setAttribute("aria-label", "More pages");
  for (const [text, href] of LINKS) {
    const link = document.createElement("a");
    link.textContent = text;
    link.href = href;
    nav.append(link);
  }
  footer.append(nav);
  document.head.append(style);
  document.body.append(footer);
})();
