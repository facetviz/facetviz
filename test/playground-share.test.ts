import { describe, expect, it } from 'vitest';
import { EXAMPLES } from '../docs/examples-data.js';
import { codeFor, MAX_LINK, packConfig, shareLink, unpackConfig } from '../docs/playground-share.js';

const page = 'https://facetviz.github.io/facetviz/playground.html?preset=Pie#old';

describe('sharing a playground config', () => {
  it('opens the same config from the link, in any script', async () => {
    const config = { chart: { type: 'column' }, title: { text: 'Größe → 大きさ 🎉 "quoted"' }, series: [{ data: [1, null, -2.5] }] };
    const link = (await shareLink(config, page))!;
    expect(link).toMatch(/^https:\/\/facetviz\.github\.io\/facetviz\/playground\.html#config=[\w-]+$/);
    expect(await unpackConfig(link.split('#config=')[1])).toEqual(config);
  });

  it('has a link for nearly every example, and none for what is too long', async () => {
    const links = await Promise.all(EXAMPLES.map(async (e: { title: string; cfg: object }) => ({ title: e.title, link: await shareLink(e.cfg, page) })));
    expect(links.filter((l) => !l.link).map((l) => l.title)).toEqual(['Boost — 30,000 points']);
    for (const { link } of links) if (link) expect(link.length).toBeLessThanOrEqual(MAX_LINK);
  });

  it('refuses a damaged link, what is not a config, and one that unpacks to far more', async () => {
    const good = await packConfig({ series: [] });
    for (const bad of ['', '%%%', 'AAAA', good.slice(0, 5)]) await expect(unpackConfig(bad), bad).rejects.toThrow();
    for (const other of [[1], null, 'text', 3]) await expect(unpackConfig(await packConfig(other))).rejects.toThrow('no config');
    await expect(unpackConfig(await packConfig({ text: 'a'.repeat(3_000_000) }))).rejects.toThrow('too long');
  });

  it('writes the code for a chart, a card and a table', () => {
    expect(codeFor({ chart: { type: 'pie' }, series: [] })).toBe("import { FacetViz } from 'facetviz';\n\nnew FacetViz('#chart', {\n  chart: {\n    type: \"pie\"\n  },\n  series: []\n});\n");
    expect(codeFor({ value: 3 })).toContain("new FacetCard('#chart'");
    expect(codeFor({ rows: [], columns: [] })).toContain("new FacetTable('#chart'");
  });
});
