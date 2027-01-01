import { chromium, type Browser, type BrowserContextOptions, type Locator, type Page } from 'playwright-core';
import { afterAll, beforeAll, expect, inject } from 'vitest';
import { plainText } from '@/components/rich-text';
import { parseExams, type Attempt } from '@/lib/attempts';
import { getSet } from '@/lib/content';
import { ALL, solveHref } from '@/lib/links';
import { fold, type Answer, type State } from '@/lib/log';
import type { Label } from '@/lib/model';
import { parseSaved, type Resume } from '@/lib/progress';
import { EXAMS_KEY, STORAGE_KEY } from '@/lib/storage-key';
import { connectGoogle } from './google';

/** Grilele de pe site, cu enunțul așa cum se vede pe ecran. */
export const QUESTIONS = getSet(ALL).questions.map((q) => ({ ...q, stem: plainText(q.stem) }));
/** Adresa la care se rezolvă o grilă: în capitolul ei. */
export function solveAt(id: string) {
  const { subject, chapter } = QUESTIONS.find((q) => q.id === id)!, filter = { subject: subject.slug, chapter: chapter.slug };
  return solveHref(filter, getSet(filter).questions.findIndex((q) => q.id === id), id);
}
export const PHONE: BrowserContextOptions = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

/** Progresul, așa cum îl scria prima versiune a site-ului. Se citește și astăzi, deci testele pornesc de la el. */
export type OldProgress = { answers: Record<string, Answer>; resume: Resume | null };

let browser: Browser;
/** Erorile apărute în pagină în timpul testelor. La final trebuie să nu fie niciuna. */
const errors: string[] = [];

/** Folosește Edge-ul instalat, într-un profil gol, fără să deschidă ferestre. */
export function withBrowser() {
  beforeAll(async () => { browser = await chromium.launch({ channel: process.env.TEST_BROWSER ?? 'msedge' }); });
  afterAll(async () => { await browser?.close(); expect(errors).toEqual([]); });
}

/** Adresa întreagă a unei pagini din site. */
export const to = (at: string) => inject('baseUrl') + at;
/** Deschide o pagină ca un elev nou sau ca unul care are deja progres (`saved`) ori teste de admitere (`exams`). */
export async function open(at = '/', { saved, exams, ...options }: BrowserContextOptions & { saved?: OldProgress | string; exams?: { attempts: Attempt[] } } = {}): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ro-RO', ...options });
  for (const [key, value] of [[STORAGE_KEY, saved], [EXAMS_KEY, exams]] as const) if (value) await context.addInitScript(([name, text]) => { if (!localStorage.getItem(name)) localStorage.setItem(name, text); }, [key, typeof value === 'string' ? value : JSON.stringify(value)]);
  // Ce se copiază rămâne în pagină: testele nu ating clipboardul calculatorului pe care rulează.
  await context.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { Object.assign(window, { copied: text }); } } }); });
  await connectGoogle(context);
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text()) && !/\.supabase\.co\/|accounts\.google\.com\//.test(m.location().url)) errors.push(`${page.url()}: ${m.text()}`); });
  // O bucată de site care lipsește nu oprește pagina, dar o încetinește. Singura adresă greșită are voie să fie cea cerută de test.
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('nu-exista') && !r.url().includes('.supabase.co/')) errors.push(`${r.status()}: ${r.url()}`); });
  await page.goto(to(at));
  await ready(page);
  return page;
}
/** Așteaptă până când pagina răspunde la acțiuni. Un om nu este atât de rapid, un test da. */
export const ready = (page: Page) => page.waitForFunction(() => {
  const all = [...document.querySelectorAll('main a, main button, main input')];
  return all.length > 0 && all.every((e) => Object.keys(e).some((k) => k.startsWith('__react'))) && !document.querySelector('[data-await]');
});

/** Răspunsuri salvate: la grilele din `wrong` greșit, la celelalte corect. */
export const answered = (ids: string[], wrong: string[] = []): OldProgress => ({
  resume: null,
  answers: Object.fromEntries(QUESTIONS.filter((q) => ids.includes(q.id)).map((q) => [q.id, wrong.includes(q.id) ? { chosen: q.options.find((o) => o.label !== q.correct)!.label, correct: false } : { chosen: q.correct, correct: true }])),
});
const stored = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key);
export const savedExams = async (page: Page) => parseExams(await stored(page, EXAMS_KEY)).attempts;
export const saved = async (page: Page): Promise<State & { resume: Resume | null }> => { const { log, resume } = parseSaved(await stored(page, STORAGE_KEY)); return { ...fold(log), resume }; };

export const copied = (page: Page) => page.evaluate(() => (window as unknown as { copied?: string }).copied ?? null);
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).locator('visible=true');
export const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true }).locator('visible=true');
/** Acasă, prin logo: merge la fel pe calculator și pe telefon, unde meniul este mai scurt. */
export const goHome = async (page: Page) => { await page.getByRole('link', { name: 'grile iași, prima pagină' }).click(); await page.getByRole('heading', { level: 1, name: /^Grile pentru admiterea/ }).waitFor(); };
export const title = (page: Page) => page.getByRole('heading', { level: 1 }).innerText();
export const pick = (page: Page, label: Label) => page.locator(`main input[value=${label}]`).check({ force: true });
export const pathOf = (page: Page) => page.url().slice(inject('baseUrl').length);
/** Nuanța unei culori de pe ecran: verde, portocaliu, albastru, roșu sau galben. */
export const hue = (at: Locator, property: 'color' | 'backgroundColor' = 'backgroundColor') => at.evaluate((e, p) => {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  canvas.fillStyle = getComputedStyle(e)[p];
  canvas.fillRect(0, 0, 1, 1);
  const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  if (max - min < 8) return 'neutru';
  const h = (60 * (max === r ? (g - b) / (max - min) : max === g ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min)) + 360) % 360;
  return h < 12 || h > 345 ? 'roșu' : h < 40 ? 'portocaliu' : h < 65 ? 'galben' : h < 175 ? 'verde' : h > 205 && h < 230 ? 'albastru' : `altă nuanță, ${Math.round(h)}`;
}, property);
export const see = (page: Page, text: string | RegExp) => page.getByText(text).locator('visible=true').first().waitFor();
export type { Page };
