import path from 'node:path';
import { defineConfig } from 'vitest/config';

const resolve = { alias: { '@content': path.join(import.meta.dirname, 'content'), '@': path.join(import.meta.dirname, 'src') } };
export default defineConfig({ test: { projects: [
  // Repede: conținutul grilelor și regulile site-ului.
  { resolve, test: { name: 'grile', include: ['tests/*.test.ts'], env: { DOAR_PUBLIC: '1' } } },
  // Baza de date și funcția administrării, într-un PostgreSQL pornit în memorie.
  { resolve, test: { name: 'baza', include: ['tests/db/*.test.ts'], env: { DOAR_PUBLIC: '1' } } },
  // Într-un browser adevărat, pe site-ul construit.
  { resolve, test: { name: 'site', include: ['tests/site/*.test.ts'], env: { DOAR_PUBLIC: '1' }, globalSetup: 'tests/site/setup.ts', testTimeout: 40_000, hookTimeout: 30_000 } },
] } });
