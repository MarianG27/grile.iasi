// Verifică fișierele din content/. O grilă scrisă greșit oprește testul și spune care este și ce are.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getSubjects, readSubject } from '@/lib/content';
import { LABELS, type Question } from '@/lib/model';
import { plainText } from '@/components/rich-text';

const dir = path.resolve(import.meta.dirname, '../content');
const files = readdirSync(dir).filter((f) => f.endsWith('.json')).map((name) => ({ name, raw: readFileSync(path.join(dir, name), 'utf8') }));
const questions = files.flatMap((f) => readSubject(JSON.parse(f.raw)));
/** Explicațiile rămân în fișiere, scrise și verificate, chiar dacă site-ul nu le arată deocamdată. */
type Notes = { id: string; explicatie: string; variante: { deCe?: string }[] };
const notes = new Map(files.flatMap((f) => (JSON.parse(f.raw) as { capitole: { grile: Notes[] }[] }).capitole.flatMap((c) => c.grile)).map((g) => [g.id, { explanation: g.explicatie, why: g.variante.map((v) => v.deCe) }]));
const texts = (q: Question) => [q.stem, notes.get(q.id)!.explanation, ...q.options.map((o) => o.text), ...notes.get(q.id)!.why.flatMap((w) => w ?? [])];
/** Lista grilelor care nu respectă o regulă. Trebuie să fie goală. */
const broken = (rule: (q: Question) => boolean) => questions.filter((q) => !rule(q)).map((q) => q.id);

describe('conținutul grilelor', () => {
  it('toate fișierele din content/ sunt folosite de site', () => {
    expect(files.length).toBeGreaterThan(0);
    expect(getSubjects().reduce((sum, s) => sum + s.total, 0)).toBe(questions.length);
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
    expect(broken((q) => notes.get(q.id)!.why.every((w, i) => (LABELS[i] === q.correct ? w === undefined : (w?.length ?? 0) >= 15)))).toEqual([]);
    expect(broken((q) => notes.get(q.id)!.explanation.length >= 60)).toEqual([]);
  });
  it('textele sunt scrise îngrijit', () => {
    expect(broken((q) => texts(q).every((t) => t === t.trim() && !/ {2}|[şţŞŢ"]|\.{3}/.test(t)))).toEqual([]);
    expect(broken((q) => texts(q).every((t) => !/[~^{}]/.test(plainText(t))))).toEqual([]);
    expect(broken((q) => /[?:)]$/.test(q.stem))).toEqual([]);
    expect(broken((q) => /[.!]$/.test(notes.get(q.id)!.explanation) && notes.get(q.id)!.why.every((w) => !w || w.endsWith('.')))).toEqual([]);
  });
  it('adresele materiilor și capitolelor sunt unice, fără diacritice și cu cel puțin o literă', () => {
    const subjects = getSubjects();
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
