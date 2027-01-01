// Verifică fișierele din content/. O grilă scrisă greșit oprește testul și spune care este și ce are.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CATALOG, slugOf } from '../supabase/functions/_shared/catalog.ts';
import { groupSubjects, hideDemos, readSubject } from '@/lib/content';
import { LABELS, type Question } from '@/lib/model';
import { plainText } from '@/components/rich-text';

const dir = path.resolve(import.meta.dirname, '../content');
const read = (folder: string) => readdirSync(folder).filter((f) => f.endsWith('.json')).sort().map((name) => ({ name, raw: readFileSync(path.join(folder, name), 'utf8') }));
/** Fișierele materiilor au și explicații. Cele din manual/ au în schimb pagina din carte. */
const files = read(dir), manual = read(path.join(dir, 'manual'));
const explained = files.flatMap((f) => readSubject(JSON.parse(f.raw))), written = manual.flatMap((f) => readSubject(JSON.parse(f.raw))), questions = [...explained, ...written];
/** Explicațiile rămân în fișiere, scrise și verificate, chiar dacă site-ul nu le arată deocamdată. */
type Notes = { id: string; explicatie: string; variante: { deCe?: string }[] };
const notes = new Map(files.flatMap((f) => (JSON.parse(f.raw) as { capitole: { grile: Notes[] }[] }).capitole.flatMap((c) => c.grile)).map((g) => [g.id, { explanation: g.explicatie, why: g.variante.map((v) => v.deCe) }]));
const texts = (q: Question) => [q.stem, ...q.options.map((o) => o.text), ...[notes.get(q.id)?.explanation, ...(notes.get(q.id)?.why ?? [])].flatMap((t) => t ?? [])];
/** Lista grilelor care nu respectă o regulă. Trebuie să fie goală. */
const broken = (rule: (q: Question) => boolean, list = questions) => list.filter((q) => !rule(q)).map((q) => q.id);
afterEach(() => { vi.unstubAllEnvs(); });

describe('conținutul grilelor', () => {
  it('toate fișierele din content/ sunt folosite de site, iar demonstrativele se ascund unde sunt altele', async () => {
    vi.stubEnv('DOAR_PROBA', '');
    vi.resetModules();
    const { getSubjects } = await import('@/lib/content');
    expect(getSubjects().flatMap((s) => s.chapters.flatMap((c) => c.ids)).sort()).toEqual(hideDemos(questions).map((q) => q.id).sort());
    expect(getSubjects().map((s) => [s.slug, s.demo])).toEqual([['biologie', false], ['chimie-organica', true], ['fizica', true]]);
  });
  it('fiecare grilă are un cod unic, de forma bio-001', () => {
    expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length);
    expect(broken((q) => /^[a-z]{3}-\d{3,}$/.test(q.id))).toEqual([]);
  });
  it('fiecare grilă are cinci variante diferite și un singur răspuns corect', () => {
    expect(broken((q) => q.options.length === 5 && new Set(q.options.map((o) => o.text.trim().toLowerCase())).size === 5)).toEqual([]);
    expect(broken((q) => LABELS.includes(q.correct))).toEqual([]);
  });
  it('fiecare variantă greșită spune de ce este greșită, iar cea corectă are explicația', () => {
    expect(broken((q) => notes.get(q.id)!.why.every((w, i) => (LABELS[i] === q.correct ? w === undefined : (w?.length ?? 0) >= 15)), explained)).toEqual([]);
    expect(broken((q) => notes.get(q.id)!.explanation.length >= 60, explained)).toEqual([]);
  });
  it('textele sunt scrise îngrijit', () => {
    expect(broken((q) => texts(q).every((t) => t === t.trim() && !/ {2}|[şţŞŢ"]|\.{3}/.test(t)))).toEqual([]);
    expect(broken((q) => texts(q).every((t) => !/[~^{}]/.test(plainText(t))))).toEqual([]);
    expect(broken((q) => /[?:)]$/.test(q.stem))).toEqual([]);
    expect(broken((q) => /[.!]$/.test(notes.get(q.id)!.explanation) && notes.get(q.id)!.why.every((w) => !w || w.endsWith('.')), explained)).toEqual([]);
    expect(broken((q) => q.options.every((o) => !o.text.endsWith('.')), written)).toEqual([]);
  });
  it('adresele materiilor și capitolelor sunt unice, fără diacritice și cu cel puțin o literă', () => {
    const subjects = groupSubjects(questions);
    expect(new Set(subjects.map((s) => s.slug)).size).toBe(subjects.length);
    for (const s of subjects) {
      expect(new Set(s.chapters.map((c) => c.slug)).size).toBe(s.chapters.length);
      for (const { slug } of [s, ...s.chapters]) expect(slug).toMatch(/^(?=.*[a-z])[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });
  it('răspunsul corect nu poate fi ghicit după literă', () => {
    for (const label of LABELS) expect(questions.filter((q) => q.correct === label).length).toBeLessThanOrEqual(Math.ceil(questions.length * 0.4));
  });
});

describe('grilele scrise după manual', () => {
  const chapters = CATALOG.find((s) => s.slug === 'biologie')!.chapters;
  it('au câte un fișier de capitol, cu numele și locul din programă', () => {
    for (const f of manual) {
      const { capitole } = JSON.parse(f.raw) as { capitole: { nume: string; adresa: string; grile: unknown[] }[] }, [{ nume, adresa, grile }] = capitole;
      expect([f.name, capitole.length, adresa, grile.length]).toEqual([`${String(chapters.indexOf(nume) + 1).padStart(2, '0')}-${adresa}.json`, 1, slugOf(nume), 100]);
    }
  });
  it('spun după ce carte sunt scrise și la ce pagină se găsește răspunsul', () => {
    expect(written.length).toBeGreaterThan(0);
    expect(broken((q) => /^grilă scrisă după manualul .+, pagina \d+$/.test(q.source ?? ''), written)).toEqual([]);
  });
  it('nu se repetă și nu sunt prezentate ca subiecte oficiale', () => {
    const keys = written.map((q) => `${q.stem} ${q.options.find((o) => o.label === q.correct)!.text}`.toLowerCase());
    expect(written.filter((_, i) => keys.indexOf(keys[i]) !== i).map((q) => q.id)).toEqual([]);
    expect(broken((q) => !texts(q).some((t) => /oficial|admitere|subiect/i.test(t)), written)).toEqual([]);
  });
  it('au răspunsul corect la fel de des pe fiecare literă, în fiecare capitol', () => {
    for (const s of groupSubjects(written)[0].chapters) expect([s.name, LABELS.map((l) => written.filter((q) => q.chapter.slug === s.slug && q.correct === l).length)]).toEqual([s.name, [20, 20, 20, 20, 20]]);
  });
});

describe('grilele demonstrative', () => {
  const demo = questions.filter((q) => q.demo);
  it('sunt zece, din toate cele trei materii', () => {
    expect(demo).toHaveLength(10);
    expect([...new Set(demo.map((q) => q.subject.name))]).toEqual(['Biologie', 'Chimie organică', 'Fizică']);
  });
  it('nu sunt prezentate ca subiecte oficiale', () => {
    expect(demo.filter((q) => texts(q).some((t) => /oficial|admitere|subiect/i.test(t)))).toEqual([]);
  });
});
