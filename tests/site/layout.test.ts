// Fiecare ecran, pe fiecare mărime: nimic ieșit din pagină, nimic acoperit, totul ușor de atins și de citit.
import { describe, expect, it } from 'vitest';
import { getExams } from '@/lib/content';
import type { Attempt } from '@/lib/attempts';
import { examTime } from '@/lib/exam';
import { inspect, violations } from './checks';
import { answered, button, open, pick, PHONE, QUESTIONS, solveAt, withBrowser, type Page } from './helpers';

withBrowser();
const some = answered(['bio-001', 'bio-002', 'bio-003'], ['bio-003']);
const verify = async (page: Page) => { await pick(page, 'A'); await button(page, 'Verifică').click(); await page.locator('[data-answer]').waitFor(); await button(page, 'Copiază grila').click(); await button(page, 'Grila este copiată').waitFor(); };
/** Un test început acum `ago` milisecunde, cu unele răspunsuri greșite. Cel terminat rămâne și în lista de pe pagina testului. */
const [EXAM] = getExams(), exam = (ago: number, end: number | null = null): { attempts: Attempt[] } => ({ attempts: [{ number: 1, size: EXAM.length, start: Date.now() - ago, end, correct: 6, answers: Object.fromEntries(EXAM.slice(0, 8).map((q, i) => [q.id, i % 3 === 2 ? q.options.find((o) => o.label !== q.correct)!.label : q.correct])) }] });
type Screen = { name: string; at: string; saved?: typeof some; exams?: { attempts: Attempt[] }; act?: (page: Page) => Promise<unknown> };
const SCREENS: Screen[] = [
  { name: 'acasă, prima vizită', at: '/' },
  { name: 'acasă, cu progres și un test început', at: '/', saved: some, exams: exam(60_000) },
  { name: 'acasă, urmează chimia', at: '/', saved: answered(['bio-001', 'bio-002', 'bio-003', 'bio-004']) },
  { name: 'capitolele, cu progres', at: '/grile/', saved: answered(['bio-001', 'bio-003']) },
  { name: 'capitolele de chimie', at: '/grile/chimie-organica/' },
  { name: 'un capitol', at: '/grile/fizica/termodinamica/' },
  { name: 'un capitol cu greșeli', at: '/grile/biologie/sistemul-cardiovascular/', saved: answered(['bio-001', 'bio-002'], ['bio-002']) },
  { name: 'grilă nerezolvată', at: solveAt('fiz-003'), saved: some, act: (page) => pick(page, 'C') },
  { name: 'grilă fără alegere', at: solveAt('chi-002'), act: (page) => button(page, 'Verifică').click() },
  { name: 'grilă verificată', at: solveAt('bio-003'), act: verify },
  { name: 'chimie, grilă verificată', at: solveAt('chi-002'), act: verify },
  { name: 'fizică, grilă verificată', at: solveAt('fiz-002'), act: verify },
  { name: 'rezultat', at: '/rezolva/biologie/sistemul-cardiovascular/', saved: answered(QUESTIONS.map((q) => q.id), ['bio-002']) },
  { name: 'test, înainte', at: '/test/' },
  { name: 'test, în timpul lui', at: '/test/1/', exams: exam(60_000) },
  { name: 'test, ultimele minute', at: '/test/1/', exams: exam(examTime(EXAM.length) - 2 * 60_000) },
  { name: 'test, întrebarea de la sfârșit', at: '/test/1/', exams: exam(60_000), act: async (page) => { await button(page, 'Termină testul').first().click(); await page.getByRole('dialog').waitFor(); } },
  { name: 'test, rezultatul', at: '/test/1/', exams: exam(600_000, Date.now()) },
  { name: 'test, o greșeală', at: `/test/1/?grila=${EXAM[2].id}`, exams: exam(600_000, Date.now()) },
  { name: 'test, lista celor date', at: '/test/', exams: exam(600_000, Date.now()) },
  { name: 'statistici, prima vizită', at: '/cont/' },
  { name: 'statistici, cu răspunsuri și teste', at: '/cont/', saved: answered(QUESTIONS.map((q) => q.id), ['bio-002', 'bio-003', 'fiz-001']), exams: exam(600_000, Date.now()) },
  { name: 'ce păstrăm', at: '/confidentialitate/' },
  { name: 'termenii', at: '/termeni/' },
  { name: 'pagina lipsă', at: '/nu-exista' },
];
const TOUCH = [[320, 568], [360, 740], [390, 844], [430, 932], [600, 960], [768, 1024], [820, 1180], [1024, 768], [1180, 820]] as const;
const MOUSE = [[1024, 640], [1280, 720], [1366, 768], [1536, 864], [1920, 1080], [2560, 1440]] as const;

const checkAll = async (screen: Screen, sizes: readonly (readonly [number, number])[], touch: boolean) => {
  const page = await open(screen.at, { saved: screen.saved, exams: screen.exams, ...(touch ? { hasTouch: true, isMobile: true } : {}), viewport: { width: sizes[0][0], height: sizes[0][1] } });
  await screen.act?.(page);
  const found: string[] = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    found.push(...(await inspect(page, touch)).map((p) => `${width}×${height}: ${p}`));
  }
  await page.context().close();
  return found;
};

describe('așezarea pe ecran', () => {
  it.concurrent.each(SCREENS)('$name', async (screen) => {
    const [touch, mouse] = await Promise.all([checkAll(screen, TOUCH, true), checkAll(screen, MOUSE, false)]);
    expect([...touch, ...mouse]).toEqual([]);
  });
});

it.concurrent('cercurile de progres stau unul lângă altul, și la zece grile, și la două', async () => {
  for (const [at, exams, total] of [[`/test/1/?grila=${EXAM[0].id}`, exam(600_000, Date.now()), 10], ['/rezolva/biologie/sistemul-cardiovascular/', undefined, 2]] as const) {
    const page = await open(at, { ...PHONE, exams });
    for (const width of [320, 360, 390, 820, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const x = await page.locator('nav[aria-label="Grilele din set"] button').evaluateAll((all) => all.map((e) => e.getBoundingClientRect()).map((b) => [b.left, b.right]));
      expect(x).toHaveLength(total);
      for (let i = 1; i < x.length; i++) { const gap = x[i][0] - x[i - 1][1]; expect([width, gap >= 1.5 && gap <= 10]).toEqual([width, true]); }
    }
  }
});

describe('accesibilitate (WCAG 2.2 AA)', () => {
  it.concurrent.each(SCREENS)('$name', async (screen) => {
    const check = async (options: object) => {
      const page = await open(screen.at, { saved: screen.saved, exams: screen.exams, reducedMotion: 'reduce', ...options });
      await screen.act?.(page);
      const found = await violations(page);
      await page.context().close();
      return found;
    };
    expect((await Promise.all([check({}), check(PHONE)])).flat()).toEqual([]);
  });
});

describe('cursorul de tastatură se vede pe fiecare element', () => {
  it.concurrent.each(SCREENS)('$name', async (screen) => {
    const page = await open(screen.at, { saved: screen.saved, exams: screen.exams });
    await screen.act?.(page);
    await page.evaluate(() => { window.scrollTo(0, 0); (document.activeElement as HTMLElement | null)?.blur(); document.querySelector<HTMLElement>('dialog[open] h2, body:not(:has(dialog[open])) header a')!.focus(); });
    const seen: string[] = [];
    const hidden: string[] = [];
    for (let i = 0; i < 60; i++) {
      const at = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement;
        if (!e || e === document.body) return null;
        const shown = e.matches('input') ? e.closest('label')! : e;
        const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
        const light = ([r, g, b]: number[]) => { const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * x + 0.7152 * y + 0.0722 * z; };
        let behind: Element | null = shown.parentElement;
        while (behind && (parse(getComputedStyle(behind).backgroundColor)[3] ?? 1) === 0) behind = behind.parentElement;
        const style = getComputedStyle(shown);
        const [a, b] = [light(parse(style.outlineColor)), light(behind ? parse(getComputedStyle(behind).backgroundColor) : [255, 255, 255])];
        const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        return { key: `${e.tagName} ${(e.getAttribute('aria-label') ?? shown.textContent ?? '').trim().slice(0, 40)}`, ok: style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2 && contrast >= 3, contrast: contrast.toFixed(1) };
      });
      if (!at) break;
      seen.push(at.key);
      // Primul element primește focus din cod, nu din tastatură, deci nu are cadru.
      if (i > 0 && !at.ok) hidden.push(`${at.key} (contrast ${at.contrast})`);
      await page.keyboard.press('Tab');
    }
    expect(seen.length).toBeGreaterThan(2);
    expect(hidden).toEqual([]);
  });
});
