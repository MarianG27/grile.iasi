import path from 'node:path';
import { defineConfig } from 'vitest/config';

const resolve = { alias: { '@content': path.join(import.meta.dirname, 'content'), '@': path.join(import.meta.dirname, 'src') } };
/** Fără grilele din cărți și fără cele după manual: rămân zece, mereu aceleași, pe care testele le cunosc. */
const SAMPLE = { DOAR_PUBLIC: '1', DOAR_PROBA: '1' };
const SITE = { globalSetup: 'tests/site/setup.ts', testTimeout: 40_000, hookTimeout: 30_000 };
export default defineConfig({ test: { projects: [
  // Repede: conținutul grilelor și regulile site-ului.
  { resolve, test: { name: 'grile', include: ['tests/*.test.ts'], env: SAMPLE } },
  // Baza de date și funcția administrării, într-un PostgreSQL pornit în memorie.
  { resolve, test: { name: 'baza', include: ['tests/db/*.test.ts'], env: SAMPLE } },
  // Într-un browser adevărat, pe site-ul construit cu cele zece grile de probă.
  { resolve, test: { name: 'site', include: ['tests/site/*.test.ts'], env: SAMPLE, ...SITE } },
  // La fel, dar cu toate grilele publice, așa cum ajunge site-ul la elevi.
  { resolve, test: { name: 'complet', include: ['tests/complet/*.test.ts'], env: { DOAR_PUBLIC: '1' }, ...SITE } },
] } });
