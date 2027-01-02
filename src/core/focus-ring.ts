/**
 * The keyboard focus ring of marks and legend items. Its rules are in the page
 * once for all charts, each chart giving its own colour in `--facet-focus`,
 * and only from the first time one gets the focus: a stylesheet added makes
 * the browser work out the whole page's styles again.
 */

const CHART = '.facet-root:where([role="figure"])';
const RING = "var(--facet-focus)";

export const FOCUS_RULES = `${CHART} .facet-a11y-point:focus,${CHART} .facet-legend-item:focus{outline:none}${CHART} .facet-legend-item:focus-visible{outline:2px solid ${RING};outline-offset:2px}${CHART} .facet-a11y-point:focus-visible{filter:drop-shadow(0 0 2px ${RING}) drop-shadow(0 0 2px ${RING})}`;

/** Puts the rules where `root` is: in the page, or in its shadow root. */
export function addFocusRules(root: SVGSVGElement): void {
  const scope = root.getRootNode() as Document | ShadowRoot;
  if (scope.querySelector("style[data-facet-focus]")) return;
  const style = document.createElement("style");
  style.setAttribute("data-facet-focus", "");
  style.textContent = FOCUS_RULES;
  ((scope as Document).head ?? scope).append(style);
}
