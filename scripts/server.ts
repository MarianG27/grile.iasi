// Servește fișierele din out/, pentru site-ul pornit pe calculator și pentru teste. Se poartă ca GitHub Pages:
// folderele se deschid cu / la sfârșit, iar o adresă greșită primește 404.html.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

/** Bucățile de pagină cerute în avans se numesc __next.a.b.txt. Construite pe Windows, ajung în subfoldere: __next.a/b.txt. */
const onWindows = (asked: string) => asked.replace(/__next\.(?!_)(.+)\.txt$/, (_, name: string) => `__next.${name.replaceAll('.', '/')}.txt`);

export function siteServer(folder: string, base = '') {
  const root = path.resolve(folder);
  /** Fișierul de la o adresă, sau null dacă nu există ori este în afara folderului. */
  const find = (pathname: string) => {
    if (!pathname.startsWith(`${base}/`)) return null;
    let asked: string;
    try { asked = decodeURIComponent(pathname.slice(base.length)); } catch { return null; }
    if (asked.endsWith('/')) asked += 'index.html';
    return [asked, onWindows(asked)].map((name) => path.join(root, name)).find((file) => file.startsWith(root + path.sep) && statSync(file, { throwIfNoEntry: false })?.isFile()) ?? null;
  };
  return createServer((request, response) => {
    const { pathname, search } = new URL(request.url ?? '/', 'http://localhost');
    const file = find(pathname);
    if (!file && find(`${pathname}/`)) { response.writeHead(301, { Location: `${pathname}/${search}` }).end(); return; }
    const sent = file ?? path.join(root, '404.html');
    response.writeHead(file ? 200 : 404, { 'Content-Type': `${TYPES[path.extname(sent)] ?? 'application/octet-stream'}; charset=utf-8` });
    createReadStream(sent).pipe(response);
  });
}
