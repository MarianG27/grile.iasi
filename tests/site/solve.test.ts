import { describe, expect, it } from 'vitest';
import { button, copied, link, open, pathOf, pick, PHONE, QUESTIONS, saved, see, solveAt, title, withBrowser, type Page } from './helpers';

withBrowser();
const q4 = QUESTIONS[3];
const row = (page: Page, label: string) => page.locator('main label', { has: page.locator(`input[value=${label}]`) });
const step = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`^Grila ${n},`) });
const status = (page: Page) => page.getByRole('status').innerText();

describe('verificarea unui răspuns', () => {
  it('răspuns greșit: arată varianta corectă și alegerea ta', async () => {
    const page = await open(solveAt('bio-004'));
    expect(await title(page)).toBe(q4.stem);
    await see(page, 'Răspunsul corect apare aici după ce verifici.');
    await pick(page, 'D');
    await button(page, 'Verifică').click();
    await page.getByRole('heading', { name: 'Corect este B' }).waitFor();
    expect(await page.locator('[data-answer]').innerText()).toMatch(/Corect este B\s+tubul contort proximal/);
    expect(await row(page, 'B').innerText()).toContain('corect');
    expect(await row(page, 'D').innerText()).toContain('alegerea ta');
    expect(await page.locator('main input:enabled').count()).toBe(0);
    expect(await status(page)).toBe('Greșit. Răspunsul corect este B: tubul contort proximal.');
    expect((await saved(page)).answers).toEqual({ 'bio-004': { chosen: 'D', correct: false } });
    expect(await step(page, 1).getAttribute('aria-label')).toBe('Grila 1, răspuns greșit');
  });
  it('grila se copiază cu răspunsul tău, cel corect și rugămintea de a fi explicată, dar abia după verificare', async () => {
    const page = await open(solveAt('bio-004'));
    await pick(page, 'D');
    expect(await button(page, 'Copiază grila').count()).toBe(0);
    await button(page, 'Verifică').click();
    await see(page, 'O lipești în ChatGPT sau în alt AI, ca să-ți explice de ce.');
    await button(page, 'Copiază grila').click();
    await button(page, 'Grila este copiată').waitFor();
    await see(page, 'Acum lipește-o în ChatGPT sau în alt AI.');
    expect(await copied(page)).toBe(['Grilă de biologie, capitolul „Sistemul urinar”:', '', q4.stem, '', ...q4.options.map((o) => `${o.label}. ${o.text}`), '', 'Răspunsul meu: D', 'Răspunsul corect: B', '', 'Explică grila: de ce este corect B și de ce nu sunt corecte celelalte variante.'].join('\n'));
    // Reluată, grila are iar butonul gata de copiat.
    await button(page, 'Încearcă din nou').click();
    await pick(page, 'B');
    await button(page, 'Verifică').click();
    await page.getByRole('heading', { name: 'Corect.' }).waitFor();
    await button(page, 'Copiază grila').click();
    expect(await copied(page)).toContain('Răspunsul meu: B\nRăspunsul corect: B');
  });
  it('dacă browserul nu permite copierea, o spune', async () => {
    const page = await open(solveAt('bio-001'));
    await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined }); });
    await pick(page, 'B');
    await button(page, 'Verifică').click();
    await button(page, 'Copiază grila').click();
    await see(page, 'Browserul nu a permis copierea. Încearcă din nou.');
  });
  it('fără o variantă aleasă nu verifică nimic, ci spune ce lipsește', async () => {
    const page = await open(solveAt('bio-001'));
    await button(page, 'Verifică').click();
    await see(page, 'Alege întâi o variantă.');
    expect(await status(page)).toBe('Alege întâi o variantă.');
    expect((await saved(page)).answers).toEqual({});
    await pick(page, 'A');
    expect(await page.getByText('Alege întâi o variantă.').count()).toBe(0);
  });
  it('alegerea se poate schimba până la verificare, iar grila se poate relua după', async () => {
    const page = await open(solveAt('bio-001'));
    await pick(page, 'A');
    await pick(page, 'C');
    await button(page, 'Verifică').click();
    expect((await saved(page)).answers['bio-001'].chosen).toBe('C');
    await button(page, 'Încearcă din nou').click();
    expect((await saved(page)).answers).toEqual({});
    expect(await page.locator('main input:checked').count()).toBe(0);
    await pick(page, 'B');
    await button(page, 'Verifică').click();
    await page.getByRole('heading', { name: 'Corect.' }).waitFor();
  });
});

describe('capitole scurte', () => {
  it('un capitol cu o singură grilă, apoi capitolul următor', async () => {
    const page = await open('/rezolva/biologie/sistemul-nervos/');
    await pick(page, 'A');
    await button(page, 'Verifică').click();
    await button(page, 'Vezi rezultatul').click();
    expect(await title(page)).toBe('Răspuns corect.');
    await link(page, 'Capitolul următor').click();
    await page.getByRole('heading', { level: 1, name: /glucoza/ }).waitFor();
    expect(pathOf(page)).toBe('/rezolva/biologie/sistemul-urinar/');
    await pick(page, 'C');
    await button(page, 'Verifică').click();
    await button(page, 'Vezi rezultatul').click();
    await see(page, '0 corecte, 1 greșită. Greșeala merită reluată cât timp o ții minte.');
    await button(page, 'Reia greșeala').waitFor();
    await link(page, 'Alege alt capitol').click();
    await page.getByRole('heading', { name: 'Alege capitolul' }).waitFor();
  });
});

describe('pe telefon', () => {
  it('atingi varianta, apoi butonul de jos, iar răspunsul corect și butonul de copiat vin în vedere', async () => {
    const page = await open(solveAt('fiz-003'), PHONE);
    const bar = page.locator('[data-bar]');
    await button(page, 'Verifică').tap();
    expect(await bar.innerText()).toContain('Alege întâi o variantă.');
    await row(page, 'A').tap();
    await button(page, 'Verifică').tap();
    await page.getByRole('heading', { name: 'Corect este D' }).waitFor();
    await page.waitForFunction(() => {
      const note = document.querySelector('aside > div')!.getBoundingClientRect();
      return note.top >= 0 && note.bottom <= document.querySelector('[data-bar]')!.getBoundingClientRect().top;
    });
    await button(page, 'Vezi rezultatul').tap();
    expect(await title(page)).toBe('Ai terminat setul.');
    await page.waitForFunction(() => window.scrollY === 0);
  });
});
