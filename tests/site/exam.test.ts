// Testul de admitere, de la pornirea ceasului până la greșeli. Pe site-ul de probă este unul singur, din cele zece grile.
import { describe, expect, it } from 'vitest';
import type { Attempt } from '@/lib/attempts';
import { examTime } from '@/lib/exam';
import { getExams } from '@/lib/content';
import type { Label } from '@/lib/model';
import { plainText } from '@/components/rich-text';
import { button, copied, goHome, link, open, pathOf, pick, PHONE, ready, saved, savedExams, see, title, withBrowser, type Page } from './helpers';

withBrowser();
const [EXAM] = getExams(), LIMIT = examTime(EXAM.length), stem = (i: number) => plainText(EXAM[i].stem);
const wrong = (i: number) => EXAM[i].options.find((o) => o.label !== EXAM[i].correct)!.label;
const sheet = (page: Page) => page.getByRole('list', { name: 'Grilele din test' }).getByRole('button');
const states = (page: Page) => sheet(page).evaluateAll((all) => all.map((e) => e.getAttribute('aria-label')!.replace(/^Grila \d+, /, '')));
const at = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true }).waitFor();
const dialog = (page: Page) => page.getByRole('dialog');
/** Un test început acum `ago` milisecunde, cu răspunsuri la primele grile. */
const started = (ago: number, answers: Label[] = [], change: Partial<Attempt> = {}): { attempts: Attempt[] } => ({ attempts: [{ number: 1, size: EXAM.length, start: Date.now() - ago, end: null, correct: 0, answers: Object.fromEntries(answers.map((l, i) => [EXAM[i].id, l])), ...change }] });

describe('testul de admitere', () => {
  it('de pe prima pagină până la greșeli, fără să spună nimic înainte de sfârșit', async () => {
    const page = await open('/');
    await link(page, 'Fă un test').click();
    await at(page, 'Test de admitere');
    await see(page, '10 grile de biologie, chimie organică și fizică, din toate cele 9 capitole.');
    await see(page, /^20\s+min, câte două minute de grilă, ca la examen$/);
    await button(page, 'Începe testul').click();
    await at(page, stem(0));
    expect(pathOf(page)).toBe('/test/1/');
    expect(await page.getByRole('timer').innerText()).toMatch(/^0:(20:00|19:5\d)$/);
    // Șapte corecte, una greșită, două fără răspuns. Nimic nu arată ce este bine.
    for (let i = 0; i < 9; i++) {
      await at(page, stem(i));
      if (i !== 4) await pick(page, i === 2 ? wrong(i) : EXAM[i].correct);
      expect([await button(page, 'Verifică').count(), await page.locator('[data-answer]').count(), await page.getByText('Sursa:').count()]).toEqual([0, 0, 0]);
      await button(page, 'Următoarea').click();
    }
    expect(await states(page)).toEqual(EXAM.map((q, i) => (i === 4 || i === 9 ? 'fără răspuns' : `ai ales ${i === 2 ? wrong(i) : q.correct}`)));
    await see(page, /^8 din 10 grile cu răspuns$/);
    await button(page, 'Termină testul').first().click();
    await see(page, 'Ai răspuns la 8 din 10 grile. Cele fără răspuns nu aduc puncte.');
    await dialog(page).getByRole('button', { name: 'Înapoi la grile' }).click();
    await dialog(page).waitFor({ state: 'hidden' });
    await button(page, 'Termină testul').first().click();
    await dialog(page).getByRole('button', { name: 'Termină testul' }).click();

    await at(page, 'Ai terminat testul.');
    await see(page, /^Testul 1: 7 din 10 corecte, în 1\s+min\.$/);
    expect(await states(page)).toEqual(EXAM.map((_, i) => (i === 2 ? 'răspuns greșit' : i === 4 || i === 9 ? 'fără răspuns' : 'rezolvată corect')));
    const repeat = page.getByRole('region', { name: 'De repetat' });
    expect((await repeat.getByRole('link').allInnerTexts()).map((t) => t.replace(/\s+/g, ' '))).toEqual([expect.stringMatching(new RegExp(`^${EXAM[2].chapter.name} 1 greșită din \\d$`))]);

    await button(page, 'Vezi greșelile').click();
    await at(page, stem(2));
    await page.getByRole('heading', { name: `Corect este ${EXAM[2].correct}` }).waitFor();
    await button(page, 'Următoarea greșeală').click();
    await at(page, stem(4));
    await button(page, 'Copiază grila').click();
    expect(await copied(page)).toContain(`Răspunsul meu: niciunul\nRăspunsul corect: ${EXAM[4].correct}`);
    await button(page, 'Următoarea greșeală').click();
    await at(page, stem(9));
    expect(await button(page, 'Încearcă din nou').count()).toBe(0);
    await button(page, 'Înapoi la rezultat').click();
    await at(page, 'Ai terminat testul.');
    expect(pathOf(page)).toBe('/test/1/');
    // Progresul de pe capitole rămâne neatins, dar cele opt răspunsuri intră în statistică.
    expect(await saved(page)).toMatchObject({ answers: {}, resume: null, tries: 8, right: 7 });
  });
  it('butonul Înapoi al telefonului închide greșeala, nu testul', async () => {
    const page = await open('/test/1/', { ...PHONE, exams: started(LIMIT + 1000, [wrong(0)], { end: Date.now() }) });
    await at(page, 'Timpul s-a terminat.');
    await sheet(page).nth(6).tap();
    await at(page, stem(6));
    await button(page, 'Grila următoare').tap();
    await at(page, stem(7));
    await page.reload();
    await ready(page);
    await at(page, stem(7));
    await page.goBack();
    await at(page, 'Timpul s-a terminat.');
  });
  it('se continuă după reîncărcare și de pe prima pagină, cu răspunsurile și ceasul lui', async () => {
    const page = await open('/', { exams: started(5 * 60_000 + 1000, ['A', 'B']) });
    await see(page, /^Mai ai 15\s+min$/);
    await link(page, 'Continuă testul').click();
    await at(page, 'Testul 1 este început.');
    await see(page, /^Ai răspuns la 2 din 10 grile\. Mai ai 15\s+min\.$/);
    await link(page, 'Continuă testul').click();
    await at(page, stem(2));
    expect(await page.getByRole('timer').innerText()).toMatch(/^0:14:\d\d$/);
    await pick(page, 'D');
    await page.reload();
    await ready(page);
    expect([await title(page), (await states(page)).slice(0, 4)]).toEqual([stem(3), ['ai ales A', 'ai ales B', 'ai ales D', 'fără răspuns']]);
    // Un răspuns se poate schimba până la sfârșit.
    await sheet(page).nth(2).click();
    await pick(page, 'E');
    expect((await savedExams(page))[0].answers[EXAM[2].id]).toBe('E');
  });
  it('când trece timpul, se încheie singur', async () => {
    const page = await open('/test/1/', { exams: started(LIMIT - 2500, [EXAM[0].correct]) });
    await at(page, stem(1));
    expect(await page.getByRole('timer').innerText()).toMatch(/^0:00:0[123]$/);
    await see(page, 'Timpul s-a terminat.');
    await see(page, /^Testul 1: 1 din 10 corecte, în 20\s+min\.$/);
    expect((await savedExams(page))[0]).toMatchObject({ correct: 1 });
  });
  it('dacă timpul a trecut cât site-ul era închis, rămâne ce ai răspuns', async () => {
    const exams = started(24 * 60 * 60_000, [EXAM[0].correct, EXAM[1].correct]), page = await open('/', { exams });
    await see(page, 'Timpul s-a terminat');
    await link(page, 'Vezi rezultatul').click();
    await at(page, 'Testul 1 s-a încheiat.');
    await see(page, 'Timpul s-a terminat. Vezi cum te-ai descurcat.');
    await link(page, 'Vezi rezultatul').click();
    await at(page, 'Timpul s-a terminat.');
    expect((await savedExams(page))[0]).toMatchObject({ correct: 2, end: exams.attempts[0].start + LIMIT });
    // Testele date rămân în listă și în istoric, iar cel de acum se poate da din nou.
    await link(page, 'Alt test').click();
    await page.getByRole('link', { name: /^2\/10 corecte\s*Testul 1/ }).click();
    await button(page, 'Dă din nou acest test').click();
    await at(page, 'Test de admitere');
    expect((await savedExams(page)).length).toBe(1);
    await button(page, 'Începe testul').click();
    await at(page, stem(0));
    expect((await savedExams(page)).map((a) => a.end === null)).toEqual([false, true]);
  });
  it('un test fără niciun răspuns se poate lăsa baltă', async () => {
    const page = await open('/test/1/', { exams: started(1000) });
    await button(page, 'Termină testul').click();
    await see(page, 'Renunți la test?');
    await dialog(page).getByRole('button', { name: 'Renunță' }).click();
    await at(page, 'Test de admitere');
    expect([pathOf(page), await savedExams(page)]).toEqual(['/test/', []]);
  });
  it('merge numai din tastatură, iar un Enter în plus nu îl termină', async () => {
    const page = await open('/test/1/', { exams: started(1000) });
    await page.keyboard.press('b');
    await page.keyboard.press('Enter');
    await page.keyboard.press('3');
    await page.keyboard.press('ArrowLeft');
    expect([await title(page), (await states(page)).slice(0, 3)]).toEqual([stem(0), ['ai ales B', 'ai ales C', 'fără răspuns']]);
    for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight');
    await at(page, stem(9));
    await page.keyboard.press('Enter');
    await dialog(page).waitFor();
    await page.keyboard.press('Enter');
    await page.keyboard.press('a');
    expect([await dialog(page).count(), (await savedExams(page))[0].end, (await states(page))[9]]).toEqual([1, null, 'fără răspuns']);
    await page.keyboard.press('Escape');
    await dialog(page).waitFor({ state: 'hidden' });
    await page.keyboard.press('a');
    expect((await states(page))[9]).toBe('ai ales A');
  });
  it('pe telefon, ceasul rămâne în vedere când cobori la foaia de răspuns', async () => {
    const page = await open('/test/1/', { ...PHONE, exams: started(1000) });
    await sheet(page).last().scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const box = (await page.getByRole('timer').boundingBox())!;
    expect([await page.evaluate(() => window.scrollY > 50), box.y >= 0, box.y < 60]).toEqual([true, true, true]);
    await sheet(page).nth(5).tap();
    await at(page, stem(5));
    await page.waitForFunction(() => window.scrollY === 0);
  });
  it('merge și într-un browser care nu permite salvarea', async () => {
    const page = await open('/nu-exista');
    await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocat'); } }); });
    await goHome(page);
    await link(page, 'Test').click();
    await button(page, 'Începe testul').click();
    await at(page, stem(0));
    await pick(page, EXAM[0].correct);
    await button(page, 'Termină testul').click();
    await dialog(page).getByRole('button', { name: 'Termină testul' }).click();
    await see(page, /^Testul 1: 1 din 10 corecte/);
  });
});
