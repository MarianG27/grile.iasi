// Fiecare ecran, pe fiecare mărime: nimic ieșit din pagină, nimic acoperit, totul ușor de atins și de citit.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { answered, button, open, pick, PHONE, QUESTIONS, withBrowser, type Page } from './helpers';

withBrowser();
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const some = answered(['bio-001', 'bio-002', 'bio-003'], ['bio-003']);
const verify = async (page: Page) => { await pick(page, 'A'); await button(page, 'Verifică').click(); await page.locator('[data-answer]').waitFor(); await page.getByRole('button', { name: /^Vezi (și|de ce)/ }).click(); };
const SCREENS: { name: string; at: string; saved?: typeof some; act?: (page: Page) => Promise<void> }[] = [
  { name: 'acasă, prima vizită', at: '/' },
  { name: 'acasă, cu progres', at: '/', saved: some },
  { name: 'acasă, urmează chimia', at: '/', saved: answered(['bio-001', 'bio-002', 'bio-003', 'bio-004']) },
  { name: 'lista completă', at: '/grile/', saved: some },
  { name: 'lista de fizică', at: '/grile/fizica/' },
  { name: 'lista filtrată', at: '/grile/chimie-organica/aminoacizi-si-proteine/' },
  { name: 'grilă nerezolvată', at: '/rezolva/?grila=fiz-003', saved: some, act: (page) => pick(page, 'C') },
  { name: 'grilă fără alegere', at: '/rezolva/?grila=chi-002', act: (page) => button(page, 'Verifică').click() },
  { name: 'grilă verificată', at: '/rezolva/?grila=bio-003', act: verify },
  { name: 'chimie, grilă verificată', at: '/rezolva/chimie-organica/?grila=chi-002', act: verify },
  { name: 'fizică, grilă verificată', at: '/rezolva/fizica/?grila=fiz-002', act: verify },
  { name: 'rezultat', at: '/rezolva/', saved: answered(QUESTIONS.map((q) => q.id), ['bio-003', 'fiz-002']) },
  { name: 'pagina lipsă', at: '/nu-exista' },
];
const TOUCH = [[320, 568], [360, 740], [390, 844], [430, 932], [600, 960], [768, 1024], [820, 1180], [1024, 768], [1180, 820]] as const;
const MOUSE = [[1024, 640], [1280, 720], [1366, 768], [1536, 864], [1920, 1080], [2560, 1440]] as const;

/** Rulează în pagină și întoarce ce nu este în regulă. */
const inspect = (page: Page, touch: boolean) => page.evaluate((touchScreen) => {
  const problems: string[] = [];
  const say = (e: Element) => `${e.tagName.toLowerCase()} „${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)}”`;
  const width = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > width) problems.push(`pagina are ${document.documentElement.scrollWidth}px pe un ecran de ${width}px`);
  const shown = [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.sr-only, [class*="sr-only"]') && e.getBoundingClientRect().width > 0);
  for (const e of shown) {
    const box = e.getBoundingClientRect();
    const scrolls = e.closest('ul')?.scrollWidth !== undefined && e.closest('ul')!.scrollWidth > e.closest('ul')!.clientWidth + 1 && getComputedStyle(e.closest('ul')!).overflowX === 'auto';
    if (!scrolls && (box.left < -1 || box.right > width + 1)) problems.push(`iese din ecran: ${say(e)}`);
    const style = getComputedStyle(e);
    if (['hidden', 'clip'].includes(style.overflowX) && e.scrollWidth > e.clientWidth + 1) problems.push(`text tăiat: ${say(e)}`);
    if (e.childElementCount === 0 && e.textContent!.trim() && parseFloat(style.fontSize) < (e.matches('sub, sup') ? 10 : 11)) problems.push(`text prea mic: ${say(e)}`);
  }
  if (touchScreen) for (const e of shown.filter((x) => x.matches('main a, main button, main label, header nav a, [data-bar] button'))) {
    const box = e.getBoundingClientRect();
    // Linkurile din text și cercurile de progres au voie să fie mai mici, dar nu sub 24px.
    const small = e.matches('h2 a, p a, ol button');
    if (box.height < (small ? 21 : 40) || box.width < (small ? 24 : 40)) problems.push(`greu de atins (${Math.round(box.width)}×${Math.round(box.height)}): ${say(e)}`);
  }
  // La capătul paginii, bara fixă nu acoperă nimic.
  const bar = document.querySelector('[data-bar]');
  if (bar?.checkVisibility()) {
    window.scrollTo(0, document.documentElement.scrollHeight);
    const last = document.querySelector('footer p:last-child')!.getBoundingClientRect();
    if (last.bottom > bar.getBoundingClientRect().top) problems.push('bara de jos acoperă subsolul');
    window.scrollTo(0, 0);
  }
  return [...new Set(problems)];
}, touch);

const checkAll = async (screen: (typeof SCREENS)[number], sizes: readonly (readonly [number, number])[], touch: boolean) => {
  const page = await open(screen.at, { saved: screen.saved, ...(touch ? { hasTouch: true, isMobile: true } : {}), viewport: { width: sizes[0][0], height: sizes[0][1] } });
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

it.concurrent('cercurile de progres stau unul lângă altul, și la zece grile, și la trei', async () => {
  for (const [at, total] of [['/rezolva/', 10], ['/rezolva/fizica/', 3]] as const) {
    const page = await open(at, PHONE);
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
      const page = await open(screen.at, { saved: screen.saved, reducedMotion: 'reduce', ...options });
      await screen.act?.(page);
      await page.evaluate(axe);
      const found = await page.evaluate(async () => {
        const { violations } = await (window as unknown as { axe: { run: (o: object) => Promise<{ violations: { id: string; nodes: { html: string; failureSummary: string }[] }[] }> } }).axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] });
        return violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} ${n.failureSummary.slice(0, 200)}`));
      });
      await page.context().close();
      return found;
    };
    expect((await Promise.all([check({}), check(PHONE)])).flat()).toEqual([]);
  });
});

describe('cursorul de tastatură se vede pe fiecare element', () => {
  it.concurrent.each(SCREENS)('$name', async (screen) => {
    const page = await open(screen.at, { saved: screen.saved });
    await screen.act?.(page);
    await page.evaluate(() => { window.scrollTo(0, 0); (document.activeElement as HTMLElement | null)?.blur(); document.querySelector<HTMLElement>('header a')!.focus(); });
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
    expect(seen.length).toBeGreaterThan(3);
    expect(hidden).toEqual([]);
  });
});
