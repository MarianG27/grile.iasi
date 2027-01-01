// Site-ul cu toate grilele publice: capitolele, testele de admitere, sursa de sub grilă și pagina principală a celui intrat în cont.
import { describe, expect, it } from 'vitest';
import { getExams, getListPaths, getSet, getSetPaths, getSubjects } from '@/lib/content';
import { examHref } from '@/lib/exam';
import { count, questionCount, type Question } from '@/lib/model';
import { SESSION_KEY, SHELF_KEY } from '@/lib/storage-key';
import { plainText } from '@/components/rich-text';
import { inspect, violations } from '../site/checks';
import { answered, button, link, open, pathOf, pick, PHONE, QUESTIONS, ready, see, title, to, withBrowser, type Page } from '../site/helpers';

withBrowser();
const subjects = (page: Page) => page.getByRole('region', { name: 'Grile pe capitole' }).getByRole('link');
const biology = getSubjects()[0], [first, second] = biology.chapters;
const chapterSet = (slug: string) => getSet({ subject: 'biologie', chapter: slug }).questions;
/** O grilă cu indici în formulă și una cu variante lungi: cele mai grele de așezat pe ecran. */
const formula = chapterSet(second.slug).find((q) => q.options.some((o) => o.text.includes('~')))!;
const length = (q: Question) => q.stem.length + q.options.reduce((n, o) => n + o.text.length, 0);
const longest = biology.chapters.flatMap((c) => chapterSet(c.slug)).reduce((a, b) => (length(b) > length(a) ? b : a));
const solve = (q: Question) => `/rezolva/biologie/${q.chapter.slug}/?grila=${q.id}`;
const verify = async (page: Page) => { await pick(page, 'A'); await button(page, 'Verifică').click(); await page.locator('[data-answer]').waitFor(); /* culorile se citesc după ce panoul a apărut de tot */ await page.waitForTimeout(300); };

describe('grilele scrise după manual', () => {
  it('se aleg pe capitole, de pe prima pagină, pentru oricine, fără cont', async () => {
    const page = await open('/'), subject = subjects(page).first();
    expect(biology.total).toBe(biology.chapters.length * 100);
    expect(await subject.innerText()).toMatch(new RegExp(`^Biologie\\s+${count(biology.chapters.length, 'capitol', 'capitole')}, ${questionCount(biology.total).replace(/\./g, '\\.')}$`));
    await subject.click();
    await page.getByRole('heading', { level: 1, name: 'Alege capitolul' }).waitFor();
    const chapters = page.getByRole('list', { name: 'Capitole' }).getByRole('link');
    expect(await chapters.allInnerTexts()).toEqual(biology.chapters.map((c, i) => expect.stringMatching(new RegExp(`^${i + 1}\\s+${c.name}\\s+100 de grile$`))));
    await chapters.nth(1).click();
    await page.getByRole('heading', { level: 1, name: second.name }).waitFor();
    // Toate grilele capitolului sunt pe o singură pagină, fără alte pagini de răsfoit.
    const all = page.getByRole('list', { name: 'Grilele capitolului' }).getByRole('link');
    expect(await all.count()).toBe(100);
    await all.nth(56).click();
    await page.getByRole('heading', { level: 1, name: plainText(chapterSet(second.slug)[56].stem) }).waitFor();
  });
  it('arată sub grilă după ce manual este scrisă și pagina din el', async () => {
    const page = await open(`/rezolva/biologie/${first.slug}/`);
    expect(await title(page)).toBe(QUESTIONS[0].stem);
    await see(page, /^Sursa: grilă scrisă după manualul Barron’s „Anatomie și fiziologie umană” \(2022\), pagina \d+\.$/);
    expect(await page.getByText('Demonstrativă').count()).toBe(0);
    await pick(page, QUESTIONS[0].correct);
    await button(page, 'Verifică').click();
    await page.getByRole('heading', { name: 'Corect.' }).waitFor();
  });
  it('după ultima grilă dintr-un capitol urmează capitolul următor', async () => {
    const page = await open(`/rezolva/biologie/${first.slug}/`, { saved: answered(QUESTIONS.map((q) => q.id)) });
    expect(await title(page)).toBe('Toate corecte.');
    await link(page, 'Capitolul următor').click();
    await page.getByRole('heading', { level: 1, name: chapterSet(second.slug)[0].stem }).waitFor();
    expect(pathOf(page)).toBe(`/rezolva/biologie/${second.slug}/`);
  });
  it('au toate paginile: capitolele, seturile și testele', async () => {
    const page = await open('/'), bad: string[] = [];
    const at = [...[...getListPaths().map((p) => ['grile', ...p.cale]), ...getSetPaths().map((p) => ['rezolva', ...p.cale])].map((parts) => `/${parts.join('/')}/`), ...getExams().map((_, i) => examHref(i + 1))];
    expect(at).toHaveLength(1 + 3 + 29 + 29 + 29);
    for (let i = 0; i < at.length; i += 12) await Promise.all(at.slice(i, i + 12).map(async (a) => { const r = await page.request.get(to(a)); if (r.status() !== 200) bad.push(`${r.status()} ${a}`); }));
    expect(bad).toEqual([]);
  });
  it('încap pe orice ecran și se citesc ușor, înainte și după verificare', async () => {
    const found: string[] = [];
    for (const [at, act] of [['/'], ['/grile/biologie/'], [`/grile/biologie/${second.slug}/`], [solve(formula)], [solve(formula), verify], [solve(longest)], [solve(longest), verify]] as [string, ((page: Page) => Promise<void>)?][]) for (const touch of [true, false]) {
      const page = await open(at, { ...(touch ? PHONE : {}), reducedMotion: 'reduce' });
      await act?.(page);
      found.push(...(await violations(page)).map((v) => `${at} ${v}`));
      for (const [width, height] of touch ? [[320, 568], [390, 844], [820, 1180]] : [[1024, 640], [1366, 768], [1920, 1080]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        found.push(...(await inspect(page, touch)).map((p) => `${at} ${width}×${height}: ${p}`));
      }
      await page.context().close();
    }
    expect(found).toEqual([]);
  });
});

it('cine este intrat în cont își vede grilele lângă cele publice, nu în locul lor', async () => {
  const page = await open('/nu-exista', { ...PHONE, reducedMotion: 'reduce' }), shelf = [{ document_id: 'carte', title: 'Cartea mea', subject: 'Biologie', chapter: 'Sângele', ids: ['a', 'b', 'c'] }, { document_id: 'caiet', title: 'Caiet', subject: 'Fizică', chapter: 'Termodinamică', ids: ['d'] }];
  await page.route('**/*.supabase.co/**', (route) => route.abort());
  const session = { access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u', aud: 'authenticated', email: 'eu@exemplu.ro', app_metadata: {}, user_metadata: {}, created_at: '' } };
  await page.evaluate(([a, b, c, d]) => { localStorage.setItem(a, b); localStorage.setItem(c, d); }, [SHELF_KEY, JSON.stringify(shelf), SESSION_KEY, JSON.stringify(session)]);
  await page.goto(to('/'));
  await ready(page);
  expect((await subjects(page).allInnerTexts()).map((t) => t.replace(/\s+/g, ' '))).toEqual([`Biologie ${count(biology.chapters.length, 'capitol', 'capitole')}, ${questionCount(biology.total)}`, 'Biologie 1 capitol, 3 grile din contul tău', 'Chimie organică 3 capitole, 3 grile', 'Fizică 1 capitol, 1 grilă din contul tău']);
  expect([await violations(page), await inspect(page, true)]).toEqual([[], []]);
  await subjects(page).first().click();
  await page.getByRole('list', { name: 'Capitole' }).getByRole('link', { name: first.name }).waitFor();
});
