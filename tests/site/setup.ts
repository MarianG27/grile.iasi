// Pornește site-ul construit pe un port separat, ca testele să nu se încurce cu site-ul deschis de tine.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext { baseUrl: string }
}
const root = path.resolve(import.meta.dirname, '../..');
const PORT = 3190;

export default async function setup(project: TestProject) {
  if (!existsSync(path.join(root, '.next/BUILD_ID'))) throw new Error('Lipsește site-ul construit. Rulează npm run test:site.');
  const baseUrl = `http://127.0.0.1:${PORT}`;
  if (await fetch(baseUrl).then(() => true, () => false)) throw new Error(`Portul ${PORT} este ocupat de alt program.`);
  const server = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'start', '-p', String(PORT), '-H', '127.0.0.1'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  server.stdout.on('data', (d) => { log += d; });
  server.stderr.on('data', (d) => { log += d; });
  for (let i = 0; !(await fetch(baseUrl).then((r) => r.ok, () => false)); i++) {
    if (server.exitCode !== null || i > 100) throw new Error(`Serverul de test nu a pornit.\n${log}`);
    await new Promise((done) => setTimeout(done, 150));
  }
  project.provide('baseUrl', baseUrl);
  return async () => {
    const closed = new Promise((done) => server.once('exit', done));
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F']); else server.kill();
    await closed;
    if (/error/i.test(log)) throw new Error(`Erori în jurnalul serverului:\n${log}`);
  };
}
