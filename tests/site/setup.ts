// Deschide site-ul construit pe un port separat, ca testele să nu se încurce cu site-ul deschis de tine.
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { TestProject } from 'vitest/node';
import { siteServer } from '../../scripts/server.ts';

declare module 'vitest' {
  export interface ProvidedContext { baseUrl: string }
}
const PORT = 3190;

export default async function setup(project: TestProject) {
  // Cu SITE_URL se verifică site-ul deja publicat, la adresa lui.
  if (process.env.SITE_URL) { project.provide('baseUrl', process.env.SITE_URL.replace(/\/$/, '')); return; }
  const out = path.resolve(import.meta.dirname, '../../out');
  if (!existsSync(path.join(out, 'index.html'))) throw new Error('Lipsește site-ul construit. Rulează npm run test:site.');
  // Cu BASE_PATH=/grile.iasi se verifică exact varianta de pe GitHub Pages.
  const base = process.env.BASE_PATH ?? '';
  const server = siteServer(out, base);
  await new Promise<void>((done, fail) => { server.once('error', fail).listen(PORT, '127.0.0.1', done); });
  project.provide('baseUrl', `http://127.0.0.1:${PORT}${base}`);
  return () => new Promise<void>((done) => { server.close(() => done()); server.closeAllConnections(); });
}
