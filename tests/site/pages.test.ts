import { describe, expect, inject, it } from 'vitest';
import { answered, button, hue, link, open, pathOf, pick, PHONE, QUESTIONS, ready, saved, see, title, to, withBrowser, type Page } from './helpers';

withBrowser();
const card = (page: Page) => page.getByRole('region', { name: 'Continuă' });
const rows = (page: Page) => page.locator('main ol > li');

describe('prima pagină', () => {
  it('un elev nou începe cu prima grilă', async () => {
    const page = await open('/');
    expect((await title(page)).replace(/\s+/g, ' ')).toBe('Grile pentru admiterea la Medicină, UMF Iași.');
    expect(await page.locator('main section h2 a').allInnerTexts()).toEqual(['Biologie', 'Chimie organică', 'Fizică']);
    expect(await page.locator('main section li a').count()).toBe(9);
    expect(await card(page).innerText()).toContain('Prima grilă');
    await link(page, 'Începe').click();
    await page.getByRole('heading', { level: 1, name: QUESTIONS[0].stem }).waitFor();
  });
  it('un elev care revine continuă de unde a rămas', async () => {
    const page = await open('/rezolva/biologie/?grila=bio-001');
    await pick(page, 'B');
    await button(page, 'Verifică').click();
    await link(page, 'Acasă').click();
    await see(page, 'Ai rămas la Biologie, grila 2');
    expect(await card(page).innerText()).toMatch(/1\/10\s*rezolvate/);
    await page.reload();
    await ready(page);
    await link(page, 'Continuă').click();
    await page.getByRole('heading', { level: 1, name: QUESTIONS[1].stem }).waitFor();
    expect(pathOf(page)).toBe('/rezolva/biologie/?grila=bio-002');
  });
  it('arată progresul fiecărui capitol', async () => {
    const page = await open('/', { saved: answered(['bio-001', 'bio-002', 'bio-003'], ['bio-002']) });
    expect(await link(page, 'Sistemul cardiovascular Rezolvate: 2 din 2. Corecte: 1.').count()).toBe(1);
    expect(await link(page, 'Sistemul urinar Nerezolvat.').count()).toBe(1);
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
  it('un capitol deschide direct grilele lui, iar materia deschide lista', async () => {
    const page = await open('/');
    await page.getByRole('link', { name: /^Termodinamică/ }).click();
    await page.getByRole('heading', { level: 1, name: /gaz ideal/ }).waitFor();
    expect(pathOf(page)).toBe('/rezolva/fizica/termodinamica/');
    await link(page, 'Fizică').click();
    await page.getByRole('heading', { level: 1, name: 'Fizică' }).waitFor();
    expect(await rows(page).count()).toBe(3);
  });
});

describe('lista de grile', () => {
  it('se filtrează după materie și capitol, iar adresa ține minte filtrul', async () => {
    const page = await open('/grile/');
    expect(await rows(page).count()).toBe(10);
    const materia = page.getByRole('navigation', { name: 'Materia' });
    const capitolul = page.getByRole('navigation', { name: 'Capitolul' });
    expect(await capitolul.count()).toBe(0);
    await materia.getByRole('link', { name: 'Biologie' }).click();
    await page.getByRole('heading', { level: 1, name: 'Biologie' }).waitFor();
    expect(await rows(page).count()).toBe(4);
    expect(await capitolul.getByRole('link').allInnerTexts()).toEqual(['Toate capitolele', 'Sistemul cardiovascular', 'Sistemul nervos', 'Sistemul urinar']);
    await capitolul.getByRole('link', { name: 'Sistemul cardiovascular' }).click();
    await page.getByRole('heading', { level: 1, name: 'Sistemul cardiovascular' }).waitFor();
    expect(await rows(page).count()).toBe(2);
    expect(pathOf(page)).toBe('/grile/biologie/sistemul-cardiovascular/');
    expect(await page.locator('main [aria-current=true]').allInnerTexts()).toEqual(['Biologie', 'Sistemul cardiovascular']);
    await page.goBack();
    await page.getByRole('heading', { level: 1, name: 'Biologie' }).waitFor();
    await capitolul.getByRole('link', { name: 'Sistemul nervos' }).click();
    await link(page, 'Rezolvă grila').click();
    await page.getByRole('heading', { level: 1, name: /depolarizare/ }).waitFor();
  });
  it('o grilă din listă se deschide în filtrul ei, iar starea se vede în listă', async () => {
    const page = await open('/grile/chimie-organica/');
    await rows(page).nth(1).getByRole('link').click();
    await page.getByRole('heading', { level: 1, name: /etanol/ }).waitFor();
    expect(pathOf(page)).toBe('/rezolva/chimie-organica/?grila=chi-002');
    await pick(page, 'A');
    await button(page, 'Verifică').click();
    await page.goBack();
    await page.getByRole('heading', { level: 1, name: 'Chimie organică' }).waitFor();
    expect(await rows(page).nth(1).innerText()).toContain('Răspuns greșit');
    expect(await rows(page).nth(0).innerText()).toMatch(/Nerezolvată, grila\s+1/);
    await link(page, 'Rezolvă cele 3 grile').click();
    await page.getByRole('heading', { level: 1, name: /izomerie/ }).waitFor();
  });
  it('pe telefon, filtrul ales este adus în vedere', async () => {
    const page = await open('/grile/fizica/curent-continuu/', PHONE);
    for (const pill of await page.locator('main [aria-current=true]').all()) {
      const box = (await pill.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
    }
  });
});

describe('culoarea fiecărei materii', () => {
  const COLORS = ['verde', 'portocaliu', 'albastru'];
  it('biologia este verde, chimia portocalie și fizica albastră, pe fiecare pagină', async () => {
    const page = await open('/');
    const icons = page.locator('main section[data-subject]:has(h2 a) h2');
    expect(await Promise.all([0, 1, 2].map((i) => hue(icons.nth(i), 'color')))).toEqual(COLORS);
    expect(await Promise.all([0, 1, 2].map((i) => hue(page.locator('main section:has(h2 a) div > span').nth(i))))).toEqual(COLORS);
    await page.goto(to('/grile/'));
    await ready(page);
    for (const [i, color] of [[0, 'verde'], [3, 'verde'], [4, 'portocaliu'], [6, 'portocaliu'], [7, 'albastru'], [9, 'albastru']] as const) {
      expect([i, await hue(rows(page).nth(i).locator('a > span').first()), await hue(rows(page).nth(i).locator('a > span').first(), 'color')]).toEqual([i, color, color]);
    }
    for (const [i, slug] of ['biologie', 'chimie-organica', 'fizica'].entries()) {
      await page.goto(to(`/grile/${slug}/`));
      await ready(page);
      expect([slug, await hue(page.locator('main [aria-current=true]').first()), await hue(page.getByRole('link', { name: /^Rezolvă/ }))]).toEqual([slug, COLORS[i], COLORS[i]]);
    }
  });
  it('la rezolvare, butonul are culoarea materiei, dar corect rămâne verde și greșit roșu', async () => {
    for (const [id, color, right, wrong] of [['bio-004', 'verde', 'B', 'D'], ['chi-002', 'portocaliu', 'D', 'C'], ['fiz-002', 'albastru', 'C', 'B']] as const) {
      const page = await open(`/rezolva/?grila=${id}`);
      expect([id, await hue(button(page, 'Verifică'))]).toEqual([id, color]);
      await pick(page, wrong);
      await button(page, 'Verifică').click();
      const row = (label: string) => page.locator('main label', { has: page.locator(`input[value=${label}]`) });
      await page.locator('[data-answer]').waitFor();
      await page.waitForTimeout(250);
      expect([id, await hue(row(right)), await hue(page.locator('[data-answer]')), await hue(row(wrong)), await hue(button(page, 'Următoarea'))]).toEqual([id, 'verde', 'verde', 'roșu', color]);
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
    // O grilă care nu este în filtru, sau nu există, înseamnă începutul setului.
    await page.goto(to('/rezolva/fizica/?grila=bio-001'));
    await ready(page);
    expect(await title(page)).toBe(QUESTIONS[7].stem);
    await page.goto(to('/rezolva/biologie/?grila=%3Cscript%3E'));
    await ready(page);
    expect(await title(page)).toBe(QUESTIONS[0].stem);
  });
  it('un link direct la o grilă nu arată o clipă altă grilă', async () => {
    const page = await open('/');
    // Fără codul site-ului, pe ecran rămâne exact ce vede elevul până pornește pagina.
    await page.route(/\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
    await page.goto(to('/rezolva/fizica/'));
    expect(await title(page)).toBe(QUESTIONS[7].stem);
    expect(await page.locator('main h1').isVisible()).toBe(true);
    await page.goto(to('/rezolva/fizica/?grila=fiz-003'));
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
    await page.goto(to('/rezolva/?grila=bio-001'));
    await ready(page);
    await pick(page, 'B');
    await button(page, 'Verifică').click();
    await page.getByRole('heading', { name: 'Corect.' }).waitFor();
    await button(page, 'Următoarea').click();
    expect(await title(page)).toBe(QUESTIONS[1].stem);
    await link(page, 'Acasă').click();
    expect(await card(page).innerText()).toMatch(/1\/10/);
  });
  it('două file deschise arată același progres', async () => {
    const page = await open('/rezolva/?grila=bio-001');
    const other = await page.context().newPage();
    await other.goto(to('/grile/'));
    await ready(other);
    await pick(page, 'B');
    await button(page, 'Verifică').click();
    await other.waitForFunction(() => document.querySelector('main ol > li')!.textContent!.includes('Rezolvată corect'));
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
    for (const at of ['/', '/grile/', '/grile/fizica/', '/rezolva/', '/rezolva/biologie/sistemul-nervos/', '/nu-exista']) { await page.goto(to(at)); titles.push(await page.title()); }
    expect(titles).toEqual(['Grile Iași: admiterea la Medicină, UMF Iași', 'Toate grilele · Grile Iași', 'Fizică · Grile Iași', 'Rezolvă: toate grilele · Grile Iași', 'Rezolvă: sistemul nervos · Grile Iași', 'Pagina nu există · Grile Iași']);
  });
  it('nu cere nimic de pe alte site-uri', async () => {
    const page = await open('/nu-exista');
    const outside: string[] = [];
    page.on('request', (r) => { if (!r.url().startsWith(inject('baseUrl')) && !r.url().startsWith('data:')) outside.push(r.url()); });
    for (const at of ['/', '/grile/', '/rezolva/']) { await page.goto(to(at)); await page.waitForLoadState('networkidle'); }
    expect(outside).toEqual([]);
  });
});
