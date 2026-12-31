import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const guide = readFileSync('docs/MIGRATION.md', 'utf8');
const mentions = (name: string) => new RegExp(`\\b${name}\\b`).test(guide);

describe('docs/MIGRATION.md', () => {
  it('has every deprecated name with its replacement', () => {
    const found: string[] = [];
    for (const file of ['src/api.ts', 'src/core/options.ts']) {
      const source = readFileSync(file, 'utf8');
      for (const [, text, name] of source.matchAll(/@deprecated ([^\n]*?)\s*\*\/\s*(?:export type )?(\w+)/g)) {
        found.push(name);
        expect(mentions(name), name).toBe(true);
        for (const [, now] of text.matchAll(/`([^`]+)`/g)) expect(guide, `${name} → ${now}`).toContain(now);
      }
    }
    expect(found.length).toBe(readFileSync('src/api.ts', 'utf8').split('@deprecated').length + readFileSync('src/core/options.ts', 'utf8').split('@deprecated').length - 2);
  });
});
