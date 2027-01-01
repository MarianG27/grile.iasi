import { describe, expect, inject, it } from 'vitest';
import { answered, button, goHome, hue, link, open, pathOf, pick, PHONE, QUESTIONS, ready, saved, see, solveAt, title, to, withBrowser, type Page } from './helpers';

withBrowser();
const card = (page: Page) => page.getByRole('region', { name: 'Continuă' });
const subjects = (page: Page) => page.getByRole('region', { name: 'Grile pe capitole' }).getByRole('link');
const chapters = (page: Page) => page.getByRole('list', { name: 'Capitole' }).getByRole('link');
const bubbles = (page: Page) => page.getByRole('list', { name: 'Grilele capitolului' }).getByRole('link');

describe('prima pagină', () => {
  it('un elev nou începe cu prima grilă, alege un capitol sau dă un test', async () => {
    const page = await open('/');
    expect((await title(page)).replace(/\s+/g, ' ')).toBe('Grile pentru admiterea la Medicină, UMF Iași.');
    expect((await subjects(page).allInnerTexts()).map((t) => t.replace(/\s+/g, ' '))).toEqual(['Biologie 3 capitole, 4 grile', 'Chimie organică 3 capitole, 3 grile', 'Fizică 3 capitole, 3 grile']);
    expect((await page.getByRole('region', { name: 'Test de admitere' }).innerText()).replace(/\s+/g, ' ')).toBe('Test de admitere Grile din toate capitolele, contra cronometru, ca la examen. 10 grile 20 min Fă un test');
    expect(await card(page).innerText()).toContain('Prima grilă');
    await link(page, 'Începe').click();
    await page.getByRole('heading', { level: 1, name: QUESTIONS[0].stem }).waitFor();
  });
  it('un elev care revine continuă de unde a rămas', async () => {
    const page = await open(solveAt('bio-001'));
    await pick(page, 'B');
    await button(page, 'Verifică').click();
    await link(page, 'Acasă').click();
    await see(page, 'Ai rămas la Sistemul cardiovascular, grila 2');
    expect(await card(page).innerText()).toMatch(/1\/10\s*rezolvate/);
    await page.reload();
    await ready(page);
    await link(page, 'Continuă').click();
    await page.getByRole('heading', { level: 1, name: QUESTIONS[1].stem }).waitFor();
    expect(pathOf(page)).toBe('/rezolva/biologie/sistemul-cardiovascular/?grila=bio-002');
  });
  it('un loc ținut minte de versiunea veche a site-ului duce la grila lui, în capitolul ei', async () => {
    const page = await open('/', { saved: JSON.stringify({ answers: {}, resume: { id: 'chi-002', href: '/rezolva/3/?grila=chi-002', where: 'Ai rămas la Chimie organică, grila 6', stem: QUESTIONS[5].stem } }) });
    await see(page, 'Ai rămas la Alcooli și fenoli, grila 1');
    await link(page, 'Continuă').click();
    await page.getByRole('heading', { level: 1, name: QUESTIONS[5].stem }).waitFor();
  });
  it('spune cât ai rezolvat și ce urmează', async () => {
    const page = await open('/', { saved: answered(['bio-001', 'bio-002', 'bio-003'], ['bio-002']) });
    expect(await subjects(page).first().innerText()).toMatch(/3 din 4 grile rezolvate$/);
    await see(page, 'Urmează Biologie');
    await link(page, 'Continuă').click();
    await page.waitForURL(/sistemul-urinar/);
  });
  it('după ce ai răspuns la toate, propune greșelile sau un nou început', async () => {
    const all = QUESTIONS.map((q) => q.id);
    const page = await open('/', { saved: answered(all, ['chi-002']) });
    await see(page, '9 corecte, 1 greșită');
    await button(page, 'Reia greșeala').click();
    await page.getByRole('heading', { level: 1, name: /etanol/ }).waitFor();
    expect(Object.keys((await saved(page)).answers)).toHaveLength(9);

    const done = await open('/', { saved: answered(all) });
    await see(done, 'Toate sunt corecte.');
    await button(done, 'Ia-le de la capăt').click();
    await done.getByRole('heading', { level: 1, name: QUESTIONS[0].stem }).waitFor();
    expect((await saved(done)).answers).toEqual({});
  });
});

describe('capitolele', () => {
  it('alegi materia, apoi capitolul, apoi grila, iar drumul înapoi este același', async () => {
    const page = await open('/');
    await subjects(page).last().click();
    await page.getByRole('heading', { level: 1, name: 'Alege capitolul' }).waitFor();
    expect([pathOf(page), await page.locator('main [aria-current=true]').innerText()]).toEqual(['/grile/fizica/', 'Fizică']);
    await chapters(page).filter({ hasText: 'Termodinamică' }).click();
    await page.getByRole('heading', { level: 1, name: 'Termodinamică' }).waitFor();
    await see(page, 'Fizică, capitolul 2: 1 grilă');
    await bubbles(page).first().click();
    await page.getByRole('heading', { level: 1, name: /gaz ideal/ }).waitFor();
    expect(pathOf(page)).toBe('/rezolva/fizica/termodinamica/?grila=fiz-002');
    await link(page, 'Termodinamică').click();
    await page.getByRole('heading', { level: 1, name: 'Termodinamică' }).waitFor();
    await link(page, 'Toate capitolele').click();
    await page.getByRole('heading', { level: 1, name: 'Alege capitolul' }).waitFor();
    await page.goBack();
    await page.goBack();
    await page.getByRole('heading', { level: 1, name: /gaz ideal/ }).waitFor();
    await link(page, 'Fizică').click();
    await page.waitForURL(/grile\/fizica\/$/);
  });
  it('din meniu se deschid capitolele primei materii, iar celelalte sunt la un clic', async () => {
    const page = await open('/');
    await link(page, 'Capitole').click();
    await page.getByRole('heading', { level: 1, name: 'Alege capitolul' }).waitFor();
    expect((await chapters(page).allInnerTexts()).map((t) => t.replace(/\s+/g, ' '))).toEqual(['1 Sistemul cardiovascular 2 grile', '2 Sistemul nervos 1 grilă', '3 Sistemul urinar 1 grilă']);
    await page.getByRole('navigation', { name: 'Materia' }).getByRole('link', { name: 'Chimie organică' }).click();
    await chapters(page).filter({ hasText: 'Izomerie' }).waitFor();
    expect(await chapters(page).count()).toBe(3);
  });
  it('fiecare capitol arată cât ai rezolvat din el', async () => {
    const page = await open('/grile/biologie/', { saved: answered(['bio-001', 'bio-003'], ['bio-003']) });
    expect((await chapters(page).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim())).toEqual(['1 Sistemul cardiovascular 1 din 2 grile', 'Sistemul nervos Terminat, 0 corecte', '3 Sistemul urinar 1 grilă']);
  });
  it('foaia unui capitol are toate grilele lui, cu starea fiecăreia', async () => {
    const page = await open('/grile/biologie/sistemul-cardiovascular/'), names = () => bubbles(page).evaluateAll((all) => all.map((e) => e.getAttribute('aria-label')));
    await see(page, 'Începi cu prima sau alegi tu un număr.');
    expect(await names()).toEqual(['Grila 1, nerezolvată', 'Grila 2, nerezolvată']);
    await bubbles(page).nth(1).click();
    await page.getByRole('heading', { level: 1, name: QUESTIONS[1].stem }).waitFor();
    await pick(page, 'A');
    await button(page, 'Verifică').click();
    await page.goBack();
    await see(page, /1\s+greșită/);
    expect(await names()).toEqual(['Grila 1, nerezolvată', 'Grila 2, răspuns greșit']);
    await link(page, 'Continuă').click();
    await page.getByRole('heading', { level: 1, name: QUESTIONS[0].stem }).waitFor();
  });
  it('de pe foaie se reiau greșelile, iar un capitol terminat își arată rezultatul', async () => {
    const page = await open('/grile/biologie/sistemul-cardiovascular/', { saved: answered(['bio-001', 'bio-002'], ['bio-002']) });
    await link(page, 'Vezi rezultatul').click();
    await page.getByRole('heading', { level: 1, name: 'Ai terminat setul.' }).waitFor();
    await page.goBack();
    await button(page, 'Reia greșeala').click();
    await page.getByRole('heading', { level: 1, name: QUESTIONS[1].stem }).waitFor();
    expect(Object.keys((await saved(page)).answers)).toEqual(['bio-001']);
  });
  it('pe telefon, materia aleasă este adusă în vedere', async () => {
    const page = await open('/grile/fizica/', { ...PHONE, viewport: { width: 320, height: 568 } });
    const box = (await page.locator('main [aria-current=true]').boundingBox())!;
    expect([box.x >= 0, box.x + box.width <= 320]).toEqual([true, true]);
  });
});

describe('culoarea fiecărei materii', () => {
  const COLORS = ['verde', 'portocaliu', 'albastru'];
  it('biologia este verde, chimia portocalie și fizica albastră, pe fiecare pagină', async () => {
    const page = await open('/');
    expect(await Promise.all([0, 1, 2].map((i) => hue(subjects(page).nth(i).locator('> span').first())))).toEqual(COLORS);
    expect(await Promise.all([0, 1, 2].map((i) => hue(subjects(page).nth(i).locator('> span:nth-child(2) > span').first(), 'color')))).toEqual(COLORS);
    for (const [i, [slug, chapter]] of [['biologie', 'sistemul-nervos'], ['chimie-organica', 'izomerie'], ['fizica', 'termodinamica']].entries()) {
      await page.goto(to(`/grile/${slug}/`));
      await ready(page);
      expect([slug, await hue(page.locator('main [aria-current=true]')), await hue(chapters(page).first().locator('> span').first()), await hue(chapters(page).first().locator('> span').first(), 'color')]).toEqual([slug, COLORS[i], COLORS[i], COLORS[i]]);
      await page.goto(to(`/grile/${slug}/${chapter}/`));
      await ready(page);
      expect([slug, await hue(link(page, 'Începe')), await hue(bubbles(page).first().locator('> span'))]).toEqual([slug, COLORS[i], COLORS[i]]);
    }
  });
  it('la rezolvare, butonul are culoarea materiei, dar corect rămâne verde și greșit roșu', async () => {
    for (const [id, color, right, wrong] of [['bio-004', 'verde', 'B', 'D'], ['chi-002', 'portocaliu', 'D', 'C'], ['fiz-002', 'albastru', 'C', 'B']] as const) {
      const page = await open(solveAt(id));
      expect([id, await hue(button(page, 'Verifică'))]).toEqual([id, color]);
      await pick(page, wrong);
      await button(page, 'Verifică').click();
      const row = (label: string) => page.locator('main label', { has: page.locator(`input[value=${label}]`) });
      await page.locator('[data-answer]').waitFor();
      await page.waitForTimeout(250);
      expect([id, await hue(row(right)), await hue(page.locator('[data-answer]')), await hue(row(wrong)), await hue(button(page, 'Vezi rezultatul'))]).toEqual([id, 'verde', 'verde', 'roșu', color]);
    }
  });
  it('pe prima pagină, „Continuă” are culoarea materiei care urmează', async () => {
    const page = await open('/', { saved: answered(['bio-001', 'bio-002', 'bio-003', 'bio-004']) });
    await see(page, 'Urmează Chimie organică');
    expect(await hue(link(page, 'Continuă'))).toBe('portocaliu');
  });
});

describe('situații neobișnuite', () => {
  it('adrese greșite', async () => {
    const page = await open('/nu-exista');
    expect(await title(page)).toBe('Pagina nu există.');
    expect((await page.request.get(to('/nu-exista'))).status()).toBe(404);
    await link(page, 'Înapoi la prima pagină').click();
    await card(page).waitFor();
    // O grilă care nu este în capitol, sau nu există, înseamnă începutul setului.
    await page.goto(to('/rezolva/fizica/optica-geometrica/?grila=bio-001'));
    await ready(page);
    expect(await title(page)).toBe(QUESTIONS[7].stem);
    await page.goto(to('/rezolva/biologie/sistemul-cardiovascular/?grila=%3Cscript%3E'));
    await ready(page);
    expect(await title(page)).toBe(QUESTIONS[0].stem);
  });
  it('un link direct la o grilă nu arată o clipă altă grilă', async () => {
    const page = await open('/');
    // Fără codul site-ului, pe ecran rămâne exact ce vede elevul până pornește pagina.
    await page.route(/\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
    await page.goto(to('/rezolva/biologie/sistemul-cardiovascular/'));
    expect(await title(page)).toBe(QUESTIONS[0].stem);
    expect(await page.locator('main h1').isVisible()).toBe(true);
    await page.goto(to(solveAt('bio-002')));
    expect(await page.locator('main h1').isVisible()).toBe(false);
  });
  it('progres stricat în browser', async () => {
    const page = await open('/', { saved: '{"answers":{"bio-001":7},"resume":[' });
    expect(await card(page).innerText()).toContain('Prima grilă');
    await link(page, 'Începe').click();
    await page.waitForURL(/rezolva/);
    await pick(page, 'B');
    await button(page, 'Verifică').click();
    expect((await saved(page)).answers).toEqual({ 'bio-001': { chosen: 'B', correct: true } });
  });
  it('un browser care nu permite salvarea: grilele merg cât timp site-ul este deschis', async () => {
    const page = await open('/');
    await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocat'); } }); });
    await page.goto(to(solveAt('bio-001')));
    await ready(page);
    await pick(page, 'B');
    await button(page, 'Verifică').click();
    await page.getByRole('heading', { name: 'Corect.' }).waitFor();
    await button(page, 'Următoarea').click();
    expect(await title(page)).toBe(QUESTIONS[1].stem);
    await goHome(page);
    expect(await card(page).innerText()).toMatch(/1\/10/);
  });
  it('două file deschise arată același progres', async () => {
    const page = await open(solveAt('bio-001'));
    const other = await page.context().newPage();
    await other.goto(to('/grile/biologie/sistemul-cardiovascular/'));
    await ready(other);
    await pick(page, 'B');
    await button(page, 'Verifică').click();
    await bubbles(other).and(other.getByLabel('Grila 1, rezolvată corect')).waitFor();
  });
});

describe('legături', () => {
  it('toate linkurile din site duc undeva', async () => {
    const page = await open('/');
    const seen = new Set<string>();
    const queue = ['/'];
    while (queue.length) {
      const at = queue.pop()!;
      if (seen.has(at)) continue;
      seen.add(at);
      const response = await page.request.get(to(at), { maxRedirects: 0 });
      expect([at, response.status()]).toEqual([at, 200]);
      const base = new URL(to('/')).pathname;
      for (const [, href] of (await response.text()).matchAll(/<a [^>]*href="(\/[^"#]*)"/g)) { expect(href.startsWith(base)).toBe(true); queue.push(href.slice(base.length - 1).replaceAll('&amp;', '&')); }
    }
    expect(seen.size).toBeGreaterThan(30);
  });
  it('logo-ul și iconițele se încarcă, iar logo-ul duce acasă', async () => {
    const page = await open('/grile/');
    const logo = page.getByRole('link', { name: 'grile iași, prima pagină' }), image = logo.getByRole('img');
    expect(await image.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth > 0 && i.offsetHeight))).toBe(40);
    const icons = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll((all) => all.map((l) => (l as HTMLLinkElement).href));
    expect(icons).toHaveLength(2);
    for (const url of icons) expect([url, (await page.request.get(url)).status()]).toEqual([url, 200]);
    await logo.click();
    await page.waitForURL(to('/'));
  });
  it('salvat pe ecranul telefonului sau pe calculator, site-ul are iconița și numele lui', async () => {
    const page = await open('/grile/fizica/');
    const browser = await page.context().newCDPSession(page);
    // Întrebăm chiar browserul: citește fișierul fără greșeli și acceptă site-ul ca scurtătură.
    const { url, errors, data } = await browser.send('Page.getAppManifest');
    expect(errors).toEqual([]);
    // Ferestrele de test sunt private, iar din ele nu se poate salva nimic. Altă piedică nu trebuie să fie.
    expect((await browser.send('Page.getInstallabilityErrors')).installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([]);
    const manifest = JSON.parse(data!) as { short_name: string; start_url: string; icons: { src: string; sizes: string; purpose?: string }[] };
    expect([manifest.short_name, new URL(manifest.start_url, url).href]).toEqual(['Grile Iași', to('/')]);
    expect(manifest.icons.map((i) => [i.sizes, i.purpose])).toEqual([['192x192', undefined], ['512x512', undefined], ['512x512', 'maskable']]);
    for (const icon of manifest.icons) expect(await page.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); return `${i.naturalWidth}x${i.naturalHeight}`; }, new URL(icon.src, url).href)).toBe(icon.sizes);
    // iPhone: iconița lui și numele scurt.
    expect(await page.locator('meta[name="apple-mobile-web-app-title"]').getAttribute('content')).toBe('Grile Iași');
  });
  it('paginile au titluri proprii', async () => {
    const page = await open('/');
    const titles: string[] = [];
    for (const at of ['/', '/grile/', '/grile/fizica/', '/grile/fizica/termodinamica/', '/rezolva/biologie/sistemul-nervos/', '/test/', '/test/1/', '/cont/', '/confidentialitate/', '/termeni/', '/nu-exista']) { await page.goto(to(at)); titles.push(await page.title()); }
    expect(titles).toEqual(['Grile Iași: admiterea la Medicină, UMF Iași', 'Alege capitolul · Grile Iași', 'Fizică pe capitole · Grile Iași', 'Termodinamică · Grile Iași', 'Rezolvă: sistemul nervos · Grile Iași', 'Test de admitere · Grile Iași', 'Testul 1 · Grile Iași', 'Statistici și cont · Grile Iași', 'Confidențialitate · Grile Iași', 'Termeni · Grile Iași', 'Pagina nu există · Grile Iași']);
  });
  it('nu cere nimic de pe alte site-uri', async () => {
    const page = await open('/nu-exista');
    const outside: string[] = [];
    page.on('request', (r) => { if (!r.url().startsWith(inject('baseUrl')) && !r.url().startsWith('data:')) outside.push(r.url()); });
    for (const at of ['/', '/grile/', '/rezolva/biologie/sistemul-nervos/', '/test/1/', '/cont/']) { await page.goto(to(at)); await page.waitForLoadState('networkidle'); }
    expect(outside).toEqual([]);
  });
});
