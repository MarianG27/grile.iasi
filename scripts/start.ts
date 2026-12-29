// Pornește site-ul pentru folosire. Îl construiește din nou doar dacă s-a schimbat ceva, apoi deschide browserul.
// Cu `--fara-browser` îl pornește fără să deschidă nimic.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { get } from 'node:http';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const url = 'http://127.0.0.1:3000';
const next = (...args: string[]) => [path.join(root, 'node_modules/next/dist/bin/next'), ...args];

/** Ce răspunde la adresa site-ului: site-ul nostru, alt program sau nimic. */
const answers = () => new Promise<'site' | 'altceva' | 'nimic'>((done) => {
  get(url, { agent: false }, (response) => {
    let text = '';
    response.setEncoding('utf8').on('data', (part) => { text += part; }).on('end', () => done(text.includes('Grile Iași') ? 'site' : 'altceva'));
  }).on('error', () => done('nimic'));
});
const openBrowser = () => { if (process.platform === 'win32' && !process.argv.includes('--fara-browser')) spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore' }); };
/** Când s-a schimbat ultima dată un fișier sau ceva dintr-un folder. */
function changed(at: string): number {
  const full = path.join(root, at);
  if (!existsSync(full)) return 0;
  if (statSync(full).isFile()) return statSync(full).mtimeMs;
  return Math.max(0, ...readdirSync(full, { withFileTypes: true, recursive: true }).map((f) => statSync(path.join(f.parentPath, f.name)).mtimeMs));
}

/** Construiește site-ul dacă s-a schimbat ceva de ultima dată. Întoarce fals dacă nu a reușit. */
function prepare(): boolean {
  const built = changed('.next/BUILD_ID');
  if (!['src', 'content', 'next.config.ts', 'package-lock.json'].some((at) => changed(at) > built)) return true;
  console.log('Pregătesc site-ul. Durează câteva secunde…');
  const { status, stdout, stderr } = spawnSync(process.execPath, next('build'), { cwd: root, encoding: 'utf8' });
  if (status) console.error(`${stdout}\n${stderr}\nSite-ul nu a putut fi pregătit.`);
  return status === 0;
}

const found = await answers();
if (found === 'site') {
  console.log(`Site-ul este deja pornit: ${url}`);
  openBrowser();
} else if (found === 'altceva') {
  console.error(`Alt program folosește deja adresa ${url}. Închide-l, apoi pornește din nou site-ul.`);
  process.exitCode = 1;
} else if (!prepare()) {
  process.exitCode = 1;
} else {
  const server = spawn(process.execPath, next('start', '-p', '3000', '-H', '127.0.0.1'), { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
  server.on('exit', (code) => process.exit(code ?? 0));
  while ((await answers()) !== 'site') await new Promise((done) => setTimeout(done, 200));
  console.log(`\nSite-ul rulează: ${url}\nLasă fereastra deschisă cât timp îl folosești. Ca să îl oprești, închide fereastra.\n`);
  openBrowser();
}
