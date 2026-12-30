import { describe, expect, it } from 'vitest';
import { answered, button, copied, link, open, pathOf, pick, PHONE, QUESTIONS, ready, saved, see, title, to, withBrowser, type Page } from './helpers';

withBrowser();
const q4 = QUESTIONS[3];
const row = (page: Page, label: string) => page.locator('main label', { has: page.locator(`input[value=${label}]`) });
const step = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`^Grila ${n},`) });
const status = (page: Page) => page.getByRole('status').innerText();

describe('verificarea unui răspuns', () => {
  it('răspuns greșit: arată varianta corectă și alegerea ta', async () => {
    const page = await open('/rezolva/?grila=bio-004');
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
    expect(await step(page, 4).getAttribute('aria-label')).toBe('Grila 4, răspuns greșit');
  });
  it('grila se copiază cu răspunsul tău, cel corect și rugămintea de a fi explicată, dar abia după verificare', async () => {
    const page = await open('/rezolva/?grila=bio-004');
    await pick(page, 'D');
    expect(await button(page, 'Copiază grila').count()).toBe(0);
    await button(page, 'Verifică').click();
    await see(page, 'O lipești în ChatGPT sau în alt AI, ca să-ți explice de ce.');
    await button(page, 'Copiază grila').click();
    await button(page, 'Grila este copiată').waitFor();
    await see(page, 'Acum lipește-o în ChatGPT sau în alt AI.');
    expect(await copied(page)).toBe(['Grilă de biologie, capitolul „Sistemul urinar”:', '', q4.stem, '', ...q4.options.map((o) => `${o.label}. ${o.text}`), '', 'Răspunsul meu: D', 'Răspunsul corect: B', '', 'Explică grila: de ce este corect B și de ce nu sunt corecte celelalte variante.'].join('\n'));
    // La grila următoare butonul este iar gata de copiat.
    await step(page, 1).click();
    await pick(page, 'B');
    await button(page, 'Verifică').click();
    await page.getByRole('heading', { name: 'Corect.' }).waitFor();
    await button(page, 'Copiază grila').click();
    expect(await copied(page)).toContain('Răspunsul meu: B\nRăspunsul corect: B');
  });
  it('dacă browserul nu permite copierea, o spune', async () => {
    const page = await open('/rezolva/?grila=bio-001');
    await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined }); });
    await pick(page, 'B');
    await button(page, 'Verifică').click();
    await button(page, 'Copiază grila').click();
    await see(page, 'Browserul nu a permis copierea. Încearcă din nou.');
  });
  it('fără o variantă aleasă nu verifică nimic, ci spune ce lipsește', async () => {
    const page = await open('/rezolva/?grila=bio-001');
    await button(page, 'Verifică').click();
    await see(page, 'Alege întâi o variantă.');
    expect(await status(page)).toBe('Alege întâi o variantă.');
    expect((await saved(page)).answers).toEqual({});
    await pick(page, 'A');
    expect(await page.getByText('Alege întâi o variantă.').count()).toBe(0);
  });
  it('alegerea se poate schimba până la verificare, iar grila se poate relua după', async () => {
    const page = await open('/rezolva/?grila=bio-001');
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

describe('trecerea de la o grilă la alta', () => {
  it('înainte, înapoi și direct la un număr, cu alegerea neverificată păstrată', async () => {
    const page = await open('/rezolva/?grila=bio-001');
    expect(await button(page, 'Grila anterioară').isDisabled()).toBe(true);
    await pick(page, 'C');
    await button(page, 'Grila următoare').click();
    expect(await title(page)).toBe(QUESTIONS[1].stem);
    expect(pathOf(page)).toBe('/rezolva/?grila=bio-002');
    await step(page, 10).click();
    expect(await title(page)).toContain('Doi rezistori');
    expect(await button(page, 'Grila următoare').isDisabled()).toBe(true);
    expect(await step(page, 10).getAttribute('aria-current')).toBe('step');
    await step(page, 1).click();
    expect(await page.locator('main input:checked').getAttribute('value')).toBe('C');
    await button(page, 'Grila următoare').click();
    await button(page, 'Grila anterioară').click();
    expect(await title(page)).toBe(QUESTIONS[0].stem);
  });
  it('butonul Înapoi al browserului se întoarce la grila la care ai rămas', async () => {
    const page = await open('/');
    await link(page, 'Începe').click();
    await page.waitForURL(/rezolva/);
    await step(page, 6).click();
    await link(page, 'Grile').click();
    await page.getByRole('heading', { name: 'Toate grilele' }).waitFor();
    await page.goBack();
    await page.getByRole('heading', { level: 1, name: /etanol/ }).waitFor();
    expect(pathOf(page)).toBe('/rezolva/?grila=chi-002');
    await page.reload();
    await ready(page);
    expect(await title(page)).toContain('etanol');
  });
  it('butonul principal sare peste grilele rezolvate și revine la cele lăsate în urmă', async () => {
    const page = await open('/rezolva/?grila=bio-002', { saved: answered(['bio-003', 'chi-001', 'chi-002', 'chi-003', 'fiz-001', 'fiz-002', 'fiz-003']) });
    await pick(page, 'E');
    await button(page, 'Verifică').click();
    await button(page, 'Continuă').click();
    expect(await title(page)).toBe(QUESTIONS[3].stem);
    await pick(page, 'B');
    await button(page, 'Verifică').click();
    await button(page, 'Continuă').click();
    expect(await title(page)).toBe(QUESTIONS[0].stem);
  });
});

describe('tot setul, de la prima grilă la rezultat', () => {
  it('zece grile, două greșite, apoi reluate până sunt toate corecte', async () => {
    const page = await open('/rezolva/');
    const wrong = ['bio-002', 'fiz-001'];
    for (const [i, q] of QUESTIONS.entries()) {
      expect(await title(page)).toBe(q.stem);
      expect(await step(page, i + 1).getAttribute('aria-current')).toBe('step');
      await pick(page, wrong.includes(q.id) ? q.options.find((o) => o.label !== q.correct)!.label : q.correct);
      await button(page, 'Verifică').click();
      await button(page, i === 9 ? 'Vezi rezultatul' : 'Următoarea').click();
    }
    expect(await title(page)).toBe('Ai terminat setul.');
    await see(page, '8 corecte, 2 greșite. Greșelile merită reluate cât timp le ții minte.');
    await see(page, '8/10');
    expect(pathOf(page)).toBe('/rezolva/');
    expect(await page.locator('section[aria-labelledby=gresite] li').count()).toBe(2);

    await page.getByRole('button', { name: /sânge bogat în oxigen/ }).click();
    expect(await title(page)).toBe(QUESTIONS[1].stem);
    await button(page, 'Vezi rezultatul').click();
    await button(page, 'Reia greșelile').click();
    expect(await title(page)).toBe(QUESTIONS[1].stem);
    expect(Object.keys((await saved(page)).answers)).toHaveLength(8);
    await pick(page, 'E');
    await button(page, 'Verifică').click();
    await button(page, 'Continuă').click();
    expect(await title(page)).toBe(QUESTIONS[7].stem);
    await pick(page, 'A');
    await button(page, 'Verifică').click();
    await button(page, 'Vezi rezultatul').click();
    expect(await title(page)).toBe('Toate corecte.');
    await see(page, '10/10');
    await button(page, 'Ia-le de la capăt').click();
    expect((await saved(page)).answers).toEqual({});
    expect(await title(page)).toBe(QUESTIONS[0].stem);
  });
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
    await link(page, 'Alege alte grile').click();
    await page.getByRole('heading', { name: 'Toate grilele' }).waitFor();
  });
});

describe('numai din tastatură', () => {
  it('literele și cifrele aleg, Enter verifică și trece mai departe, săgețile schimbă grila', async () => {
    const page = await open('/rezolva/');
    await page.keyboard.press('Enter');
    await see(page, 'Alege întâi o variantă.');
    await page.keyboard.press('a');
    await page.keyboard.press('2');
    expect(await page.locator('main input:checked').getAttribute('value')).toBe('B');
    await page.keyboard.press('Enter');
    await page.getByRole('heading', { name: 'Corect.' }).waitFor();
    await page.keyboard.press('Enter');
    expect(await title(page)).toBe(QUESTIONS[1].stem);
    await page.keyboard.press('ArrowRight');
    expect(await title(page)).toBe(QUESTIONS[2].stem);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    expect(await title(page)).toBe(QUESTIONS[0].stem);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Control+e');
    expect(await page.locator('main input:checked').count()).toBe(0);
    await page.keyboard.press('E');
    await page.keyboard.press('Enter');
    expect((await saved(page)).answers['bio-002']).toEqual({ chosen: 'E', correct: true });
    // Cine lucrează din tastatură nu așteaptă animații. La primul clic, revin.
    expect(await page.locator('[data-keys]').count()).toBe(1);
    await page.mouse.click(300, 300);
    expect(await page.locator('[data-keys]').count()).toBe(0);
  });
  it('merge și amestecat cu mouse-ul, iar butoanele și linkurile cu cursorul pe ele rămân ale lor', async () => {
    const page = await open('/rezolva/');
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
    const page = await open('/rezolva/?grila=bio-001');
    await step(page, 10).focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    expect(await page.locator('main input:checked').getAttribute('value')).toBe('B');
    const ring = await row(page, 'B').evaluate((e) => getComputedStyle(e).outlineStyle + getComputedStyle(e).outlineWidth);
    expect(ring).toBe('solid3px');
    await page.keyboard.press('Enter');
    await page.getByRole('heading', { name: 'Corect.' }).waitFor();
  });
});

describe('pe telefon', () => {
  it('atingi varianta, apoi butonul de jos, iar răspunsul corect și butonul de copiat vin în vedere', async () => {
    const page = await open('/rezolva/?grila=fiz-003', PHONE);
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
    await button(page, 'Continuă').tap();
    expect(await title(page)).toBe(QUESTIONS[0].stem);
    await page.waitForFunction(() => window.scrollY === 0);
  });
});
