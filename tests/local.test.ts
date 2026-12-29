// Grilele din culegeri rămân pe calculator: se citesc dintr-un folder pe care Git îl ignoră.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSources, getSubjects, readLocal, readSubject } from '@/lib/content';

const root = path.resolve(import.meta.dirname, '..');
const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
afterEach(() => { vi.unstubAllEnvs(); });

describe('culegerile de pe calculator', () => {
  it('nu ajung pe GitHub: folderul este ignorat și nu are niciun fișier în Git', () => {
    expect(git('check-ignore', 'content-local/orice.json')).toBe('content-local/orice.json');
    expect(git('ls-files', 'content-local')).toBe('');
  });
  it('nicio grilă publică nu este luată dintr-o carte', () => {
    for (const file of ['biologie', 'chimie-organica', 'fizica']) expect(readFileSync(path.join(root, `content/${file}.json`), 'utf8')).not.toContain('"sursa"');
    expect([getSources(), getSubjects().reduce((n, s) => n + s.total, 0) > 0]).toEqual([[], true]);
  });
  it('când folderul există, grilele apar cu sursa lor; altfel site-ul merge fără ele', () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'grile-'));
    try {
      writeFileSync(path.join(folder, 'carte.json'), JSON.stringify({ materie: 'Biologie', adresa: 'biologie', sursa: '„O carte”', capitole: [{ nume: 'Sângele', adresa: 'sangele', grile: [{ id: 'umf-0001', enunt: 'x:', variante: [{ text: 'a' }, { text: 'b' }], corect: 'B', explicatie: '', loc: 'cap. 14, grila 1' }] }] }));
      expect(readLocal(folder)).toEqual([]);
      vi.stubEnv('DOAR_PUBLIC', '');
      expect(readLocal(folder).flatMap(readSubject)).toMatchObject([{ id: 'umf-0001', correct: 'B', explanation: '', demo: false, source: '„O carte”, cap. 14, grila 1', chapter: { slug: 'sangele' } }]);
      expect(readLocal(path.join(folder, 'nu-exista'))).toEqual([]);
    } finally { rmSync(folder, { recursive: true, force: true }); }
  });
});
