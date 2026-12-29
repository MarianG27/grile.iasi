// Construiește o copie a site-ului și o deschide pe un port separat, ca testele să nu se încurce cu site-ul deschis de tine.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import type { TestProject } from 'vitest/node';
import { siteServer } from '../../scripts/server.ts';

declare module 'vitest' {
  export interface ProvidedContext { baseUrl: string }
}
const root = path.resolve(import.meta.dirname, '../..');
const PORT = 3190, OUT_DIR = 'out-test';
/** O adresă care nu există: în teste, cererile către ea primesc răspuns de la baza pornită în memorie. */
const SUPABASE = { NEXT_PUBLIC_SUPABASE_URL: 'https://proba.supabase.co', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_proba' };

export default async function setup(project: TestProject) {
  // Cu SITE_URL se verifică site-ul deja publicat, la adresa lui.
  if (process.env.SITE_URL) { project.provide('baseUrl', process.env.SITE_URL.replace(/\/$/, '')); return; }
  const { status, stdout, stderr } = spawnSync(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'build'], { cwd: root, encoding: 'utf8', env: { ...process.env, ...SUPABASE, OUT_DIR, DOAR_PUBLIC: '1' } });
  if (status) throw new Error(`Site-ul nu a putut fi construit.\n${stdout}\n${stderr}`);
  // Cu BASE_PATH=/grile.iasi se verifică exact varianta de pe GitHub Pages.
  const base = process.env.BASE_PATH ?? '';
  const server = siteServer(path.join(root, OUT_DIR), base);
  await new Promise<void>((done, fail) => { server.once('error', fail).listen(PORT, '127.0.0.1', done); });
  project.provide('baseUrl', `http://127.0.0.1:${PORT}${base}`);
  return () => new Promise<void>((done) => { server.close(() => done()); server.closeAllConnections(); });
}
