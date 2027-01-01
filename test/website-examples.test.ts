import { expect, it } from 'vitest';
import { EXAMPLES } from '../docs/examples-data.js';

const typesIn = (value: unknown): string[] => {
  if (!value || typeof value !== 'object') return [];
  const { type } = value as { type?: unknown };
  return [...(typeof type === 'string' ? [type] : []), ...Object.values(value).flatMap(typesIn)];
};

it('every example on the website draws the chart types it is listed for', () => {
  const wrong = (EXAMPLES as { title: string; types: string[]; cfg: unknown }[]).flatMap(({ title, types, cfg }) =>
    types.filter((type) => !typesIn(cfg).includes(type)).map((type) => `${title}: ${type}`));
  expect(wrong).toEqual([]);
});
