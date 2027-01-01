// Contul elevului, de la vizitator la al doilea dispozitiv: pagina adevărată și baza de date adevărată, cu toate regulile ei. Simulat este doar Google.
import { beforeEach, describe, expect, it } from 'vitest';
import { getExams } from '@/lib/content';
import { EXAMS_KEY, GOOGLE_KEY, SESSION_KEY, STORAGE_KEY } from '@/lib/storage-key';
import { inspect, violations } from './checks';
import { button, goHome, link, open, PHONE, pick, QUESTIONS, ready, see, solveAt, title, to, withBrowser, type Page } from './helpers';
import { ADMIN, fakeSupabase } from './supabase';

withBrowser();
const ANA = { email: 'ana@exemplu.ro', name: 'Ana Pop' }, ION = { email: 'ion@exemplu.ro', name: 'Ion' };
let server: Awaited<ReturnType<typeof fakeSupabase>>;
beforeEach(async () => { server = await fakeSupabase(async () => { throw new Error('fără AI aici'); }); }, 60_000);

/** Un dispozitiv nou: alt browser, fără nimic salvat, legat de aceeași bază de date. */
const device = async (at = '/', options: Parameters<typeof open>[1] = {}) => { const page = await open('/nu-exista', options); await server.connect(page); await page.goto(to(at)); await ready(page); return page; };
const signIn = async (page: Page, who = ANA) => {
  server.google.person = who;
  await page.goto(to('/cont/'));
  await button(page, 'Continuă cu Google').click();
  await page.getByRole('heading', { level: 1, name: new RegExp(`${who.name}!$`) }).waitFor();
};
const signOut = async (page: Page) => { await page.goto(to('/cont/')); await button(page, 'Ieși din cont').click(); await button(page, 'Continuă cu Google').waitFor(); };
const solve = async (page: Page, id: string, right = true) => {
  const q = QUESTIONS.find((x) => x.id === id)!;
  await page.goto(to(solveAt(id)));
  await pick(page, right ? q.correct : q.options.find((o) => o.label !== q.correct)!.label);
  await button(page, 'Verifică').click();
  await page.locator('[data-answer]').waitFor();
};
const tile = async (page: Page, name: string) => (await page.getByRole('region', { name, exact: true }).innerText()).replace(/\s+/g, ' ');
const events = () => server.db.look<{ email: string; question_id: string; what: string }>('select email, question_id, what from events join auth.users on id = user_id order by at, question_id');
/** Așteaptă până ajunge în cont tot ce s-a făcut. */
const synced = async (page: Page) => { await page.goto(to('/cont/')); await see(page, /^Totul este salvat în contul/); };

describe('contul cu Google', () => {
  it('vizitator, cont făcut singur la prima intrare, progres adus în el, apoi același progres pe telefon', async () => {
    // Fără cont: statistica merge, dar numai pe acest dispozitiv.
    const laptop = await device('/');
    await solve(laptop, 'bio-001');
    await solve(laptop, 'bio-002', false);
    await link(laptop, 'Intră în cont').click();
    await laptop.getByRole('heading', { level: 1, name: 'Statisticile tale' }).waitFor();
    expect([await tile(laptop, 'Grile rezolvate'), await tile(laptop, 'Răspunsuri corecte')]).toEqual(['Grile rezolvate 2 din 10 pe site', 'Răspunsuri corecte 50% 1 din 2']);
    expect(await events()).toEqual([]);

    // Prima intrare face contul. Ce s-a rezolvat înainte se aduce doar dacă vrea.
    await signIn(laptop);
    expect(await title(laptop)).toBe('Bine ai venit, Ana Pop!');
    expect(await laptop.getByRole('region', { name: 'Progresul de pe acest dispozitiv' }).innerText()).toContain('Ai 2 grile rezolvate aici, fără cont.');
    expect([await violations(laptop), await inspect(laptop, false)]).toEqual([[], []]);
    await button(laptop, 'Adu-le în cont').click();
    await see(laptop, 'Bună, Ana Pop!');
    await see(laptop, 'Totul este salvat în contul ana@exemplu.ro.');
    expect((await events()).map((e) => [e.email, e.question_id])).toEqual([[ANA.email, 'bio-001'], [ANA.email, 'bio-002']]);
    expect(await laptop.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBeNull();

    // Ieșirea nu lasă nimic pe laptop.
    await signOut(laptop);
    await laptop.waitForFunction(() => localStorage.length === 0);
    await goHome(laptop);
    await see(laptop, 'Prima grilă');

    // Pe telefon, același cont are totul la locul lui.
    const phone = await device('/cont/', PHONE);
    await signIn(phone);
    await see(phone, 'Bună, Ana Pop!');
    expect(await tile(phone, 'Grile rezolvate')).toBe('Grile rezolvate 2 din 10 pe site');
    expect([await violations(phone), await inspect(phone, true)]).toEqual([[], []]);
    await solve(phone, 'fiz-001');
    await synced(phone);

    // Laptopul, din nou în cont, vede și ce s-a făcut pe telefon.
    await signIn(laptop);
    await see(laptop, 'Bună, Ana Pop!');
    expect(await tile(laptop, 'Grile rezolvate')).toBe('Grile rezolvate 3 din 10 pe site');
    expect((await server.db.look('select id from auth.users')).length).toBe(3);
  });
  it('un test dat pe un dispozitiv apare cu scorul lui pe celălalt', async () => {
    const [exam] = getExams(), now = Date.now(), answers = Object.fromEntries(exam.map((q) => [q.id, q.correct]));
    const laptop = await device('/cont/', { exams: { attempts: [{ number: 1, size: exam.length, start: now - 60_000, end: null, correct: 0, answers }] } });
    await laptop.goto(to('/test/1/'));
    await button(laptop, 'Termină testul').click();
    await laptop.getByRole('dialog').getByRole('button', { name: 'Termină testul' }).click();
    await see(laptop, /^Testul 1: 10 din 10 corecte/);
    await signIn(laptop);
    expect(await laptop.getByRole('region', { name: 'Progresul de pe acest dispozitiv' }).innerText()).toContain('Ai 10 grile rezolvate și 1 test dat aici, fără cont.');
    await button(laptop, 'Adu-le în cont').click();
    await see(laptop, /^Totul este salvat în contul/);
    expect(await server.db.look('select number, size, correct from exams')).toEqual([{ number: 1, size: 10, correct: 10 }]);

    const phone = await device('/cont/', PHONE);
    await signIn(phone);
    await see(phone, 'Bună, Ana Pop!');
    expect([await tile(phone, 'Teste de admitere'), await tile(phone, 'Grile rezolvate')]).toEqual(['Teste de admitere 10/10 cel mai bun din 1 test', 'Grile rezolvate 10 din 10 pe site']);
    await phone.goto(to('/test/1/'));
    await see(phone, /^Testul 1: 10 din 10 corecte/);
  });
  it('doi elevi pe același calculator nu își văd unul altuia nimic', async () => {
    const page = await device('/cont/');
    await signIn(page);
    await solve(page, 'bio-001');
    await synced(page);
    await signOut(page);
    await signIn(page, ION);
    expect(await title(page)).toBe('Bine ai venit, Ion!');
    expect(await page.locator('main').innerText()).not.toContain('Ana');
    await solve(page, 'fiz-002', false);
    await synced(page);
    expect((await events()).map((e) => [e.email, e.question_id])).toEqual([[ANA.email, 'bio-001'], [ION.email, 'fiz-002']]);
    // Nici cerând direct de la server, cu sesiunea lui, Ion nu primește ceva de la Ana.
    const seen = await page.evaluate(async ([host, key]) => {
      const { access_token } = JSON.parse(localStorage.getItem(key)!);
      return Promise.all(['events', 'exams', 'questions'].map(async (t) => (await (await fetch(`${host}/rest/v1/${t}?select=*`, { headers: { authorization: `Bearer ${access_token}` } })).json() as { question_id?: string }[]).map((r) => r.question_id)));
    }, [server.host.replace('/**', ''), SESSION_KEY]);
    expect(seen).toEqual([['fiz-002'], [], []]);
  });
  it('fără internet se lucrează mai departe, iar răspunsurile pleacă atunci când revine', async () => {
    const page = await device('/cont/');
    await signIn(page);
    await page.unroute(server.host);
    await page.route(server.host, (route) => route.abort());
    await solve(page, 'bio-001');
    await page.goto(to('/cont/'));
    await see(page, /^1 răspuns așteaptă să ajungă în cont\./);
    await button(page, 'Ieși din cont').click();
    await see(page, '1 răspuns nu a ajuns încă în cont. Verifică internetul și încearcă din nou.');
    await button(page, 'Înapoi').click();
    await page.unroute(server.host);
    await server.connect(page);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await see(page, /^Totul este salvat în contul/);
    expect((await events()).map((e) => e.question_id)).toEqual(['bio-001']);
  });
  it('răspunsurile altcuiva de pe un dispozitiv împrumutat se pot șterge în loc să fie aduse', async () => {
    const page = await device('/');
    await solve(page, 'bio-001');
    await signIn(page);
    await button(page, 'Nu sunt ale mele').click();
    await see(page, 'Nu se mai pot aduce înapoi.');
    await button(page, 'Șterge-le').click();
    await page.getByRole('region', { name: 'Progresul de pe acest dispozitiv' }).waitFor({ state: 'hidden' });
    expect([await page.evaluate((keys) => keys.map((k) => localStorage.getItem(k)), [STORAGE_KEY, EXAMS_KEY]), await events()]).toEqual([[null, null], []]);
  });
  it('contul se poate șterge, cu tot ce ține de el', async () => {
    const page = await device('/cont/');
    await signIn(page);
    await solve(page, 'bio-001');
    await synced(page);
    await button(page, 'Șterge contul').click();
    await see(page, /Nu se poate anula\.$/);
    await button(page, 'Înapoi').click();
    expect((await events()).length).toBe(1);
    await button(page, 'Șterge contul').click();
    await button(page, 'Șterge contul').click();
    await button(page, 'Continuă cu Google').waitFor();
    expect([await events(), (await server.db.look<{ email: string }>('select email from auth.users')).map((u) => u.email).sort()]).toEqual([[], ['admin@exemplu.ro', 'altcineva@exemplu.ro']]);
    await page.waitForFunction(() => localStorage.length === 0);
  });
  it('cine renunță la Google se întoarce la statistică, cu butonul pregătit', async () => {
    const page = await device('/');
    await solve(page, 'bio-001');
    server.google.person = null;
    await page.goto(to('/cont/'));
    await button(page, 'Continuă cu Google').click();
    await see(page, 'Nu ai terminat intrarea cu Google. Poți încerca din nou.');
    expect([await tile(page, 'Grile rezolvate'), new URL(page.url()).hash]).toEqual(['Grile rezolvate 1 din 10 pe site', '']);
    await signIn(page);
  });
  it('o dovadă care nu răspunde la cererea noastră nu deschide niciun cont', async () => {
    const page = await device('/'), proof = ['x', Buffer.from(JSON.stringify({ ...ION, nonce: 'x' })).toString('base64url'), 'x'].join('.');
    for (const kept of [null, '{"nonce":"abc","state":"altul"}', 'stricat']) {
      await page.evaluate(([key, value]) => { if (value) localStorage.setItem(key!, value); }, [GOOGLE_KEY, kept]);
      await page.goto(to(`/cont/#id_token=${proof}&state=ales`));
      await page.reload();
      await page.goto('about:blank');
      await page.goto(to(`/cont/#id_token=${proof}&state=ales`));
      await see(page, 'Intrarea a expirat. Încearcă din nou.');
      expect([new URL(page.url()).hash, await page.evaluate((key) => localStorage.getItem(key), SESSION_KEY)]).toEqual(['', null]);
    }
  });
  it('administratorul are și el statistica lui, dar contul nu și-l poate șterge de aici', async () => {
    const page = await device('/admin/');
    await page.getByLabel('Email').fill(ADMIN.email);
    await page.getByLabel('Parola').fill(ADMIN.password);
    await button(page, 'Intră în cont').click();
    await button(page, 'Ieși din cont').waitFor();
    await page.goto(to('/cont/'));
    await see(page, 'Bine ai venit, admin!');
    await button(page, 'Șterge contul').click();
    await button(page, 'Șterge contul').click();
    await see(page, 'Contul de administrator nu se șterge din site.');
  });
});

describe('statistica', () => {
  it('reluarea unei grile nu șterge nimic din ea; se schimbă abia când răspunzi din nou', async () => {
    const page = await device('/');
    await solve(page, 'bio-001');
    await solve(page, 'bio-002', false);
    await button(page, 'Încearcă din nou').click();
    await page.goto(to('/cont/'));
    expect(await tile(page, 'Răspunsuri corecte')).toBe('Răspunsuri corecte 50% 1 din 2');
    await solve(page, 'bio-002');
    await page.goto(to('/cont/'));
    expect([await tile(page, 'Grile rezolvate'), await tile(page, 'Răspunsuri corecte')]).toEqual(['Grile rezolvate 2 din 10 pe site', 'Răspunsuri corecte 67% 2 din 3']);
  });
  it('graficul spune fiecare zi, cu mouse-ul și din tastatură, iar harta duce la capitol', async () => {
    const page = await device('/');
    await solve(page, 'bio-001');
    await solve(page, 'bio-002', false);
    await page.goto(to('/cont/'));
    const days = page.getByRole('list', { name: 'Grile pe zile' }).getByRole('button'), section = page.getByRole('region', { name: 'Activitatea ta' });
    await see(page, '2 grile în 7 zile, 50% corecte.');
    await days.last().hover();
    await see(page, /: 2 grile, 1 corectă$/);
    await days.last().focus();
    await page.keyboard.press('ArrowLeft');
    await section.getByText(/: nicio grilă$/).waitFor();
    await button(page, '30 de zile').click();
    expect(await days.count()).toBe(30);
    await see(page, '2 grile în 30 de zile, 50% corecte.');
    const map = page.getByRole('region', { name: 'Harta capitolelor' });
    await map.getByRole('link', { name: /Sistemul cardiovascular: 2 din 2 grile rezolvate, 50% corecte$/ }).click();
    await page.getByRole('heading', { level: 1, name: 'Sistemul cardiovascular' }).waitFor();
  });
  it('Google nu află nimic până nu apeși butonul', async () => {
    const page = await device('/'), asked: string[] = [];
    page.on('request', (r) => { if (r.url().includes('google')) asked.push(r.url()); });
    for (const at of ['/', '/test/', '/confidentialitate/', '/cont/']) { await page.goto(to(at)); await page.waitForLoadState('networkidle'); }
    expect(asked).toEqual([]);
    await signIn(page);
    expect(asked).toHaveLength(1);
    const { searchParams: q } = new URL(asked[0]);
    expect([q.get('redirect_uri'), q.get('client_id'), q.get('nonce')!.length]).toEqual([to('/cont/'), 'proba.apps.googleusercontent.com', 64]);
  });
});
