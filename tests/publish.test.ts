// Publicarea: fișierele rezultate trebuie să treacă exact prin regulile site-ului.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readSubject } from '@/lib/content';
import { buildContent, formatContent, type Approved, type ContentFile } from '../supabase/functions/_shared/publish.ts';

const raw = (slug: string) => readFileSync(path.resolve(import.meta.dirname, `../content/${slug}.json`), 'utf8').replaceAll('\r\n', '\n');
const slugs = ['biologie', 'chimie-organica', 'fizica'];
const files = () => Object.fromEntries(slugs.map((s) => [s, JSON.parse(raw(s)) as ContentFile]));
const approved = (id: string, change: Partial<Approved> = {}): Approved => ({ id, public_id: null, subject: 'Biologie', chapter: 'Sângele', stem: `Enunțul ${id}:`, options: ['unu', 'doi', 'trei', 'patru', 'cinci'], answer: 'B', explanation: 'O explicație destul de lungă, ca să treacă de regulile site-ului.', why: { A: 'Nu este bună.', C: 'Nu este bună.', D: 'Nu este bună.', E: 'Nu este bună.' }, ...change });
const ids = (f: ContentFile) => f.capitole.flatMap((c) => c.grile.map((g) => g.id));

describe('publicarea', () => {
  it('fără grile noi, fișierele rămân identice, literă cu literă', () => {
    const out = buildContent(files(), [], []);
    for (const s of slugs) expect(formatContent(out.files[s])).toBe(raw(s));
  });
  it('grilele noi primesc coduri noi și capitolul lor, în ordinea din tematică', () => {
    const out = buildContent(files(), [approved('x'), approved('y', { chapter: 'Sistemul urinar' }), approved('z', { subject: 'Fizică', chapter: 'Termodinamică' })], []);
    expect(out.codes).toEqual({ x: 'bio-005', y: 'bio-006', z: 'fiz-004' });
    const chapters = out.files.biologie.capitole.map((c) => c.nume);
    expect(chapters.indexOf('Sângele')).toBeLessThan(chapters.indexOf('Sistemul cardiovascular'));
    expect(out.files.biologie.capitole.find((c) => c.adresa === 'sistemul-urinar')!.grile.map((g) => g.id)).toEqual(['bio-004', 'bio-006']);
    // Site-ul o citește corect și nu o prezintă ca demonstrativă.
    const q = readSubject(out.files.biologie).find((g) => g.id === 'bio-005')!;
    expect([q.correct, q.demo, q.figure]).toEqual(['B', false, null]);
    expect(out.files.biologie.capitole.flatMap((c) => c.grile).find((g) => g.id === 'bio-005')!.variante.map((v) => v.deCe === undefined)).toEqual([false, true, false, false, false]);
  });
  it('desenul unei grile merge odată cu ea', () => {
    const figure = 'data:image/png;base64,iVBORw0KGgo=', out = buildContent(files(), [approved('x', { figure })], []);
    expect(readSubject(out.files.biologie).find((g) => g.id === 'bio-005')!.figure).toBe(figure);
  });
  it('o corectură păstrează codul și locul, iar o grilă retrasă dispare, fără ca alta să-i ia codul', () => {
    const first = buildContent(files(), [approved('x'), approved('y'), approved('z')], []);
    const used = Object.values(first.codes);
    const again = buildContent(first.files, [approved('x', { public_id: first.codes.x, stem: 'Corectat:' }), approved('z', { public_id: first.codes.z }), approved('nou')], used);
    expect(again.codes).toEqual({ x: 'bio-005', z: 'bio-007', nou: 'bio-008' });
    const blood = again.files.biologie.capitole.find((c) => c.adresa === 'sangele')!.grile;
    expect(blood.map((g) => [g.id, g.enunt])).toEqual([['bio-005', 'Corectat:'], ['bio-007', 'Enunțul z:'], ['bio-008', 'Enunțul nou:']]);
  });
  it('mutată în alt capitol, grila își păstrează codul, iar capitolul gol dispare', () => {
    const first = buildContent(files(), [approved('x')], []);
    const moved = buildContent(first.files, [approved('x', { public_id: 'bio-005', chapter: 'Țesuturile' })], ['bio-005']);
    expect(moved.files.biologie.capitole.map((c) => c.nume)).toContain('Țesuturile');
    expect(moved.files.biologie.capitole.map((c) => c.nume)).not.toContain('Sângele');
    expect(ids(moved.files.biologie).filter((id) => id === 'bio-005')).toHaveLength(1);
  });
  it('grilele scrise direct în fișiere nu sunt atinse', () => {
    const out = buildContent(files(), [approved('x')], []);
    for (const s of slugs) for (const [i, c] of JSON.parse(raw(s)).capitole.entries()) expect(out.files[s].capitole.find((n) => n.adresa === c.adresa)).toEqual(JSON.parse(raw(s)).capitole[i]);
  });
  it('un capitol din afara tematicii oprește publicarea', () => {
    expect(() => buildContent(files(), [approved('x', { chapter: 'Astrologie' })], [])).toThrow(/Astrologie/);
  });
});
