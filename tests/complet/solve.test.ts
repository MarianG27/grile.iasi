// Un capitol întreg, de o sută de grile, rezolvat ca de un elev: înainte și înapoi, din tastatură, până la rezultat.
import { describe, expect, it } from 'vitest';
import { answered, button, goHome, link, open, pathOf, pick, QUESTIONS, ready, saved, see, title, to, withBrowser, type Page } from '../site/helpers';

withBrowser();
/** Primul capitol, adică primele o sută de grile de pe site. */
const at = `/rezolva/biologie/${QUESTIONS[0].chapter.slug}/`, ids = QUESTIONS.map((q) => q.id);
const step = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`^Grila ${n},`) });
const row = (page: Page, label: string) => page.locator('main label', { has: page.locator(`input[value=${label}]`) });
const wrongOf = (i: number) => QUESTIONS[i].options.find((o) => o.label !== QUESTIONS[i].correct)!.label;

describe('trecerea de la o grilă la alta', () => {
  it('înainte, înapoi și direct la un număr, cu alegerea neverificată păstrată', async () => {
    const page = await open(at);
    await see(page, '1 din 100 de grile');
    expect(await button(page, 'Grila anterioară').isDisabled()).toBe(true);
    await pick(page, 'C');
    await button(page, 'Grila următoare').click();
    expect([await title(page), pathOf(page)]).toEqual([QUESTIONS[1].stem, `${at}?grila=${ids[1]}`]);
    // Se văd zece cercuri odată, cele din jurul grilei deschise.
    await step(page, 10).click();
    await button(page, 'Grila următoare').click();
    expect([await title(page), await step(page, 10).count(), await step(page, 11).getAttribute('aria-current')]).toEqual([QUESTIONS[10].stem, 0, 'step']);
    await button(page, 'Grila anterioară').click();
    await step(page, 1).click();
    expect(await page.locator('main input:checked').getAttribute('value')).toBe('C');
    await page.goto(to(`${at}?grila=${ids[99]}`));
    await ready(page);
    expect([await title(page), await button(page, 'Grila următoare').isDisabled()]).toEqual([QUESTIONS[99].stem, true]);
  });
  it('butonul Înapoi al browserului se întoarce la grila la care ai rămas', async () => {
    const page = await open('/');
    await link(page, 'Începe').click();
    await page.waitForURL(/rezolva/);
    await step(page, 6).click();
    await goHome(page);
    await page.goBack();
    await page.getByRole('heading', { level: 1, name: QUESTIONS[5].stem, exact: true }).waitFor();
    await page.reload();
    await ready(page);
    expect([await title(page), pathOf(page)]).toEqual([QUESTIONS[5].stem, `${at}?grila=${ids[5]}`]);
  });
  it('butonul principal sare peste grilele rezolvate și revine la cele lăsate în urmă', async () => {
    const page = await open(`${at}?grila=${ids[1]}`, { saved: answered(ids.filter((_, i) => ![0, 1, 3].includes(i))) });
    for (const next of [3, 0]) {
      await pick(page, 'A');
      await button(page, 'Verifică').click();
      await button(page, 'Continuă').click();
      expect(await title(page)).toBe(QUESTIONS[next].stem);
    }
  });
});

it('ultimele grile dintr-un capitol, rezultatul, apoi greșelile reluate până sunt toate corecte', async () => {
  const page = await open(at, { saved: answered(ids.slice(0, 97)) });
  for (const i of [97, 98, 99]) {
    expect([await title(page), await step(page, i + 1).getAttribute('aria-current')]).toEqual([QUESTIONS[i].stem, 'step']);
    await pick(page, i === 97 ? QUESTIONS[i].correct : wrongOf(i));
    await button(page, 'Verifică').click();
    await button(page, i === 99 ? 'Vezi rezultatul' : 'Următoarea').click();
  }
  expect([await title(page), pathOf(page)]).toEqual(['Ai terminat setul.', at]);
  await see(page, '98 corecte, 2 greșite. Greșelile merită reluate cât timp le ții minte.');
  const missed = page.locator('section[aria-labelledby=gresite] li');
  expect(await missed.count()).toBe(2);
  await missed.last().getByRole('button').click();
  expect(await title(page)).toBe(QUESTIONS[99].stem);
  await button(page, 'Vezi rezultatul').click();
  await button(page, 'Reia greșelile').click();
  expect(Object.keys((await saved(page)).answers)).toHaveLength(98);
  for (const i of [98, 99]) {
    expect(await title(page)).toBe(QUESTIONS[i].stem);
    await pick(page, QUESTIONS[i].correct);
    await button(page, 'Verifică').click();
    await button(page, i === 99 ? 'Vezi rezultatul' : 'Următoarea').click();
  }
  expect(await title(page)).toBe('Toate corecte.');
  await button(page, 'Ia-le de la capăt').click();
  expect([await title(page), (await saved(page)).answers]).toEqual([QUESTIONS[0].stem, {}]);
});

describe('numai din tastatură', () => {
  it('literele și cifrele aleg, Enter verifică și trece mai departe, săgețile schimbă grila', async () => {
    const page = await open(at);
    await page.keyboard.press('Enter');
    await see(page, 'Alege întâi o variantă.');
    await page.keyboard.press('a');
    await page.keyboard.press(String('ABCDE'.indexOf(QUESTIONS[0].correct) + 1));
    expect(await page.locator('main input:checked').getAttribute('value')).toBe(QUESTIONS[0].correct);
    await page.keyboard.press('Enter');
    await page.getByRole('heading', { name: 'Corect.' }).waitFor();
    await page.keyboard.press('Enter');
    expect(await title(page)).toBe(QUESTIONS[1].stem);
    await page.keyboard.press('ArrowRight');
    expect(await title(page)).toBe(QUESTIONS[2].stem);
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
    expect(await title(page)).toBe(QUESTIONS[0].stem);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Control+e');
    expect(await page.locator('main input:checked').count()).toBe(0);
    await page.keyboard.press(QUESTIONS[1].correct);
    await page.keyboard.press('Enter');
    expect((await saved(page)).answers[ids[1]]).toEqual({ chosen: QUESTIONS[1].correct, correct: true });
    // Cine lucrează din tastatură nu așteaptă animații. La primul clic, revin.
    expect(await page.locator('[data-keys]').count()).toBe(1);
    await page.mouse.click(300, 300);
    expect(await page.locator('[data-keys]').count()).toBe(0);
  });
  it('merge și amestecat cu mouse-ul, iar butoanele și linkurile cu cursorul pe ele rămân ale lor', async () => {
    const page = await open(at);
    await row(page, 'B').click();
    await button(page, 'Verifică').click();
    await page.keyboard.press('Enter');
    expect(await title(page)).toBe(QUESTIONS[1].stem);
    await button(page, 'Grila următoare').focus();
    await page.keyboard.press('Enter');
    expect(await title(page)).toBe(QUESTIONS[2].stem);
    await link(page, 'Acasă').focus();
    await page.keyboard.press('b');
    expect(await page.locator('main input:checked').count()).toBe(0);
    await page.keyboard.press('Enter');
    await page.waitForURL(to('/'));
  });
  it('cu Tab se ajunge la variante, iar săgețile sus și jos le schimbă', async () => {
    const page = await open(at);
    await step(page, 10).focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    expect(await page.locator('main input:checked').getAttribute('value')).toBe('B');
    expect(await row(page, 'B').evaluate((e) => getComputedStyle(e).outlineStyle + getComputedStyle(e).outlineWidth)).toBe('solid3px');
    await page.keyboard.press('Enter');
    await page.locator('[data-answer]').waitFor();
  });
});
