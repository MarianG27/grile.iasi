// Testul de admitere adevărat: 78 de grile din toate capitolele, cu scorul potrivit și fără să se piardă nimic pe drum.
import { expect, it } from 'vitest';
import type { Attempt } from '@/lib/attempts';
import { getExams } from '@/lib/content';
import type { Question } from '@/lib/model';
import { plainText } from '@/components/rich-text';
import { inspect, violations } from '../site/checks';
import { button, open, PHONE, savedExams, see, withBrowser } from '../site/helpers';

withBrowser();
const [EXAM] = getExams(), size = (q: Question) => q.stem.length + q.options.reduce((n, o) => n + o.text.length, 0);
const wrong = (q: Question) => q.options.find((o) => o.label !== q.correct)!.label;

it('78 de grile rezolvate din tastatură, trei greșite, apoi următorul test', async () => {
  const page = await open('/test/'), missed = [5, 40, 77];
  await see(page, '78 de grile de biologie, din toate cele 23 de capitole.');
  await see(page, /^2\s+h\s+36\s+min, câte două minute de grilă, ca la examen$/);
  await button(page, 'Începe testul').click();
  await page.getByRole('heading', { level: 1, name: plainText(EXAM[0].stem), exact: true }).waitFor();
  expect(await page.getByRole('timer').innerText()).toMatch(/^2:3(6:00|5:5\d)$/);
  for (const [i, q] of EXAM.entries()) {
    expect(await page.locator('main h1').innerText()).toBe(plainText(q.stem));
    await page.keyboard.press(missed.includes(i) ? wrong(q) : q.correct);
    await page.keyboard.press('Enter');
  }
  await see(page, 'Ai răspuns la toate cele 78 de grile.');
  await page.getByRole('dialog').getByRole('button', { name: 'Termină testul' }).click();
  await see(page, /^Testul 1: 75 din 78 corecte, în \d+\s+min\.$/);
  expect([(await savedExams(page))[0].correct, await page.getByRole('region', { name: 'De repetat' }).getByRole('link').count()]).toEqual([75, new Set(missed.map((i) => EXAM[i].chapter.slug)).size]);
  await page.getByRole('link', { name: 'Alt test' }).click();
  await button(page, 'Începe testul').click();
  await page.waitForURL(/\/test\/2\/$/);
});

it('încape pe orice ecran, la grila cea mai lungă și la rezultat', async () => {
  const longest = EXAM.reduce((a, b) => (size(b) > size(a) ? b : a)), at = EXAM.indexOf(longest), now = Date.now();
  const answers = Object.fromEntries(EXAM.map((q, i) => [q.id, i % 4 === 3 ? wrong(q) : q.correct]).filter((_, i) => i !== at));
  const found: string[] = [];
  await Promise.all(([['grila', null], ['rezultat', now]] as const).flatMap(([name, end]) => [true, false].map(async (touch) => {
    const exams: { attempts: Attempt[] } = { attempts: [{ number: 1, size: EXAM.length, start: now - 60_000, end, correct: 58, answers }] }, page = await open('/test/1/', { ...(touch ? PHONE : {}), exams, reducedMotion: 'reduce' });
    expect(await page.locator('main h1').innerText()).toBe(end ? 'Ai terminat testul.' : plainText(longest.stem));
    found.push(...(await violations(page)).map((v) => `${name} ${v}`));
    for (const [width, height] of touch ? [[320, 568], [390, 844], [820, 1180]] : [[1024, 640], [1366, 768], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      found.push(...(await inspect(page, touch)).map((p) => `${name} ${width}×${height}: ${p}`));
    }
  })));
  expect(found).toEqual([]);
});
