import { describe, expect, it } from 'vitest';
import { CATALOG, slugOf } from '../supabase/functions/_shared/catalog.ts';

describe('lista de capitole', () => {
  it('are adrese și coduri unice, scrise corect', () => {
    expect(CATALOG.map((s) => s.code)).toEqual(['bio', 'chi', 'fiz']);
    for (const s of CATALOG) {
      expect(slugOf(s.name)).toBe(s.slug);
      expect(new Set(s.chapters.map(slugOf)).size).toBe(s.chapters.length);
      for (const c of s.chapters) { expect(slugOf(c)).toMatch(/^[a-z]+(-[a-z]+)*$/); expect(c).not.toMatch(/[şţŞŢ:]/); }
    }
    expect([slugOf('Țesutul nervos'), slugOf('Echilibrul hidro-electrolitic și acido-bazic')]).toEqual(['tesutul-nervos', 'echilibrul-hidro-electrolitic-si-acido-bazic']);
  });
});
