// Administrarea, de la intrarea în cont până la publicare: pagina adevărată, baza de date adevărată, AI simulat.
import { beforeEach, describe, expect, it } from 'vitest';
import { GroqError, type Ask } from '../../supabase/functions/_shared/groq.ts';
import { inspect, violations } from './checks';
import { button, goHome, link, open, PHONE, ready, see, title, to, withBrowser, type Page } from './helpers';
import { ADMIN, fakeSupabase, OTHER } from './supabase';

withBrowser();
const grila = (numar: number, change: object = {}) => ({ numar, capitol: null, intrebare: `Care este rolul celulei ${numar}?`, variante: ['transportă oxigen', 'apără organismul', 'coagulează sângele', 'produce hormoni', 'transmite impulsuri'], marcat: null, taiata: false, ...change });
const solved = (nr: number) => ({ nr, capitol: 14, raspuns: 'A', sigur: nr !== 2, explicatie: 'Hematiile conțin hemoglobină, o proteină cu fier care leagă oxigenul în plămâni.', deCe: { A: '', B: 'Acesta este rolul leucocitelor.', C: 'Acesta este rolul trombocitelor.', D: 'Hormonii sunt produși de glande.', E: 'Impulsurile sunt transmise de neuroni.' } });
let reading: Record<number, object | Error>;
const ask: Ask = async <T>({ user, model }: { user: unknown; model: string }) => {
  // Al doilea model nu este de acord cu primul la prima grilă fără barem.
  if (model.endsWith('-20b')) return { data: { grile: [{ nr: 1, raspuns: 'B' }, { nr: 2, raspuns: 'A' }] } as T, usage: { input: 1, output: 1 } };
  const image = Array.isArray(user) ? (user as { type: string; image_url?: { url: string } }[]).find((p) => p.type === 'image_url')!.image_url!.url : null;
  const data = image ? reading[Number(image.split('/').at(-1))] : { grile: [1, 2, 3, 4, 5].map(solved) };
  if (data instanceof Error) throw data;
  return { data: data as T, usage: { input: 1, output: 1 } };
};
/** Un PDF adevărat, cu câte un rând de text pe fiecare pagină. */
function pdf(lines: string[], [width, height] = [595, 842]): Buffer {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${lines.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${lines.length} >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  for (const [i, line] of lines.entries()) { const content = `BT /F1 18 Tf 60 ${height - 82} Td (${line}) Tj ET`; objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`); }
  return file(objects);
}
function file(objects: string[], encoding: BufferEncoding = 'utf8'): Buffer {
  let out = '%PDF-1.4\n'; const at = objects.map((o, i) => { const start = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return start; });
  const xref = out.length;
  return Buffer.from(`${out}xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((a) => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`, encoding);
}
/** O foaie scanată alb-negru, comprimată ca un fax (CCITT G4), cum fac copiatoarele: 64 de rânduri, fiecare cu mijlocul negru. */
function scan(): Buffer {
  const bits = `001${'101010'}${'000001101010'}1${'111'.repeat(63)}${'000000000001'.repeat(2)}`, image = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0').match(/.{8}/g)!.map((b) => String.fromCharCode(parseInt(b, 2))).join('');
  const content = 'q 595 0 0 842 0 0 cm /S Do Q', dictionary = `/Type /XObject /Subtype /Image /Width 64 /Height 64 /ColorSpace /DeviceGray /BitsPerComponent 1 /Filter /CCITTFaxDecode /DecodeParms << /K -1 /Columns 64 /Rows 64 >> /Length ${image.length}`;
  return file(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /S 5 0 R >> >> /Contents 4 0 R >>', `<< /Length ${content.length} >>\nstream\n${content}\nendstream`, `<< ${dictionary} >>\nstream\n${image}\nendstream`], 'latin1');
}
let server: Awaited<ReturnType<typeof fakeSupabase>>;
const start = async (options: Parameters<typeof open>[1] = {}) => { const page = await open('/', options); await page.route(server.host, server.handle); await page.goto(to('/admin/')); await page.getByRole('heading', { level: 1, name: 'Administrare' }).waitFor(); return page; };
const signIn = async (page: Page, who = ADMIN) => { await page.getByLabel('Email').fill(who.email); await page.getByLabel('Parola').fill(who.password); await button(page, 'Intră în cont').click(); };
const inside = async (options?: Parameters<typeof open>[1]) => { const page = await start(options); await signIn(page); await page.getByRole('heading', { name: 'Încarcă un test sau o carte' }).waitFor(); return page; };
const upload = async (page: Page, lines: string[], rights = 'Doar pentru mine') => { await page.getByLabel('Fișiere').setInputFiles({ name: 'Test de admitere.pdf', mimeType: 'application/pdf', buffer: pdf(lines) }); await page.getByLabel(rights).check(); await button(page, 'Încarcă').click(); };
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/a-${name}.png`, fullPage: true }); };
beforeEach(async () => { server = await fakeSupabase(ask); reading = { 1: { grile: [grila(1), grila(2)], maiSunt: false, barem: [] }, 2: { grile: [grila(3, { variante: ['a', 'b', 'c', 'd'], intrebare: 'O grilă căreia îi lipsește o variantă:' })], maiSunt: false, barem: [{ capitol: null, raspunsuri: '1A' }] } }; }, 60_000);

describe('intrarea în cont', () => {
  it('cere email și parolă și refuză parola greșită sau un cont care nu este administrator', async () => {
    const page = await start(PHONE);
    await shot(page, 'intrare');
    await signIn(page, { ...ADMIN, password: 'greșită' });
    await see(page, 'Emailul sau parola nu este bună.');
    await signIn(page, OTHER);
    await see(page, 'Contul există, dar nu este administrator.');
    expect(await page.getByText('Încarcă un test').count()).toBe(0);
    await signIn(page);
    await see(page, 'Nu ai încărcat încă nimic.');
    await page.reload();
    await see(page, 'Nu ai încărcat încă nimic.');
    await button(page, 'Ieși din cont').click();
    await button(page, 'Intră în cont').waitFor();
  });
});

describe('de la PDF la site', () => {
  it('PDF-ul se taie în pagini, AI-ul le citește, iar grilele se verifică, se aprobă și se publică', async () => {
    const page = await inside();
    await upload(page, ['Pagina unu', 'Pagina doi'], 'Scris de mine');
    await see(page, '3 grile de verificat');
    expect([...server.images.keys()].map((k) => k.split('/')[1])).toEqual(['1.jpg', '2.jpg']);
    for (const image of server.images.values()) expect([image.subarray(0, 2).toString('hex'), image.length > 5000]).toEqual(['ffd8', true]);
    await shot(page, 'documente');
    await button(page, 'Verifică grilele').click();
    // Prima are răspunsul din barem, deci fără avertisment.
    expect(await page.getByLabel('Enunțul').inputValue()).toBe('Care este rolul celulei 1?');
    expect([await page.getByLabel('Materia').inputValue(), await page.getByLabel('Capitolul').inputValue()]).toEqual(['Biologie', 'Sângele']);
    expect(await page.getByLabel('Varianta A este corectă').isChecked()).toBe(true);
    await see(page, 'Răspunsul este din document.');
    await page.getByAltText('Pagina 1 din document').waitFor();
    await page.waitForTimeout(300);
    await shot(page, 'verificare');
    await button(page, 'Aprobă').click();
    // A doua: cele două modele nu sunt de acord. Schimb răspunsul, iar „De ce nu” se mută odată cu el.
    await see(page, 'Atenție: un model AI zice A, altul zice B. Verifică în carte.');
    await page.getByLabel('Varianta B este corectă').check({ force: true });
    await button(page, 'Aprobă').click();
    await see(page, 'Lipsește explicația sau „De ce nu” la o variantă greșită.');
    await page.getByLabel('De ce nu A').fill('Acesta este rolul hematiilor.');
    await button(page, 'Aprobă').click();
    // A treia are doar patru variante: nu trece până nu o completez.
    await see(page, 'Are 4 variante, nu cinci.');
    await button(page, 'Aprobă').click();
    await see(page, 'Enunțul sau o variantă este goală.');
    await button(page, 'Respinge').click();
    await see(page, 'Ai verificat tot ce s-a citit până acum.');
    await button(page, 'Toate documentele').click();
    await see(page, '2 modificări așteaptă să ajungă pe site.');
    await button(page, 'Publică pe site').click();
    await see(page, 'Gata. Site-ul va avea 2 grile din administrare, în câteva minute.');
    await see(page, '2 aprobate, 2 pe site, 1 respinse');
    expect(server.published.map((p) => p.length)).toEqual([2]);
    const rows = await server.db.as<{ answer: string; answer_source: string; status: string }>(server.db.admin, 'select answer, answer_source, status from questions order by first_page, number');
    expect(rows).toEqual([{ answer: 'A', answer_source: 'document', status: 'aprobata' }, { answer: 'B', answer_source: 'manual', status: 'aprobata' }, { answer: 'A', answer_source: 'ai', status: 'respinsa' }]);
  });
  it('dintr-o carte „doar pentru mine” nu se poate publica nimic', async () => {
    const page = await inside();
    await upload(page, ['Pagina unu']);
    await button(page, 'Verifică grilele').click();
    await button(page, 'Aprobă').click();
    await see(page, 'Grila 1 din 1 grilă');
    await button(page, 'Toate documentele').click();
    await see(page, 'doar pentru tine');
    await see(page, '1 aprobate');
    expect(await page.getByText('să ajungă pe site').count()).toBe(0);
  });
});

describe('o carte din cont se rezolvă ca pe site', () => {
  const book = async () => {
    const [{ id }] = await server.db.as<{ id: string }>(server.db.admin, `insert into documents (title, rights, page_count, joined_at) values ('Culegerea mea', 'privat', 1, now()) returning id`);
    await server.db.as(server.db.admin, `insert into pages (document_id, number, status, joined) values ($1, 1, 'citita', true)`, [id]);
    // Două capitole; al doilea trece de limita de 1.000 de rânduri. O grilă cu răspuns de la AI așteaptă încă verificarea.
    await server.db.as(server.db.admin, `insert into questions (document_id, first_page, last_page, number, stem, options, subject, chapter, answer, answer_source, status, warnings)
      select $1::uuid, 1, 1, n, 'Întrebarea ' || n || '?', '{unu,doi,trei,patru,cinci}'::text[], 'Biologie', case when n <= 2 then 'Sângele' else 'Sistemul urinar' end, 'B', 'document'::answer_source, 'aprobata'::question_status, '{}'::text[] from generate_series(1, 1203) n
      union all select $1::uuid, 1, 1, 9999, 'Neverificată?', '{unu,doi,trei,patru,cinci}'::text[], 'Biologie', 'Sângele', 'A', 'ai'::answer_source, 'de_verificat'::question_status, '{Răspuns propus de AI, nu era în document.}'::text[]`, [id]);
  };
  it('capitole, verificare, rezultat și capitolul următor', async () => {
    await book();
    const page = await inside(PHONE);
    await see(page, 'doar pentru tine');
    await shot(page, 'carti');
    await link(page, 'Rezolvă').click();
    await see(page, '1.203 grile, doar pentru tine.');
    expect(await page.getByRole('list', { name: 'Capitole' }).getByRole('link').allInnerTexts()).toEqual([expect.stringMatching(/Sângele\s+2 grile/), expect.stringMatching(/Sistemul urinar\s+1\.201 grile/)]);
    await shot(page, 'capitole');
    expect(await violations(page)).toEqual([]);
    await page.getByRole('link', { name: /Sângele/ }).click();
    await page.getByRole('heading', { name: 'Întrebarea 1?' }).waitFor();
    await page.getByRole('radio', { name: 'unu' }).check({ force: true });
    await button(page, 'Verifică').click();
    await see(page, 'Corect este B');
    // Cartea nu are explicații, deci apare textul variantei corecte.
    expect(await page.locator('[data-answer]').innerText()).toMatch(/Corect este B\s+doi/);
    await shot(page, 'grila');
    await button(page, 'Următoarea').click();
    await page.getByRole('heading', { name: 'Întrebarea 2?' }).waitFor();
    await page.getByRole('radio', { name: 'doi' }).check({ force: true });
    await button(page, 'Verifică').click();
    await button(page, 'Vezi rezultatul').click();
    await see(page, 'Ai terminat setul.');
    await link(page, 'Capitolul următor').click();
    await page.getByRole('heading', { name: 'Întrebarea 3?' }).waitFor();
    expect(page.url()).toMatch(/#rezolva\/[\w-]+\/sistemul-urinar$/);
    // Înapoi, din telefon: la capitole ajungi prin linkul materiei, iar progresul este acolo.
    await link(page, 'Biologie').click();
    await see(page, '2 din 1.203 rezolvate: 1 corectă, 1 greșită.');
  });
  it('apare pe pagina principală cât ești în cont, iar altcineva nu vede nimic din ea', async () => {
    await book();
    const page = await inside(PHONE), card = page.getByRole('region', { name: 'Continuă' }), subjects = page.getByRole('region', { name: 'Grile pe capitole' }).getByRole('link');
    await goHome(page);
    await see(page, 'Începi cu Biologie');
    // Materiile din care nu ai încă nimic rămân cu grilele publice.
    expect(await subjects.allInnerTexts()).toEqual([expect.stringMatching(/^Biologie\s+2 capitole, 1\.203 grile din contul tău$/), expect.stringMatching(/^Chimie organică\s+3 capitole, 3 grile$/), expect.stringMatching(/^Fizică\s/)]);
    expect([await violations(page), await inspect(page, true)]).toEqual([[], []]);
    await shot(page, 'acasa');
    await subjects.first().click();
    await page.getByRole('list', { name: 'Capitole' }).getByRole('link', { name: /Sângele/ }).click();
    await page.getByRole('heading', { name: 'Întrebarea 1?' }).waitFor();
    await page.getByRole('radio', { name: 'doi' }).check({ force: true });
    await button(page, 'Verifică').click();
    await page.getByRole('heading', { name: 'Corect.' }).waitFor();
    // Revenit pe pagina principală, chiar și redeschisă: continui de unde ai rămas, iar enunțul nu se păstrează în browser.
    await goHome(page);
    await see(page, 'Ai rămas la Biologie, grila 2');
    await page.reload();
    await ready(page);
    expect(await card.innerText()).toMatch(/1\s*rezolvată\s+Ai rămas la Biologie, grila 2\s+Sângele/);
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Întrebarea');
    await link(page, 'Continuă').click();
    await page.getByRole('heading', { name: 'Întrebarea 2?' }).waitFor();
    await page.goBack();
    await see(page, 'Ai rămas la Biologie, grila 2');
    // După ce ieși din cont, pe același telefon, pagina este din nou cea publică.
    await link(page, 'Administrare').click();
    await button(page, 'Ieși din cont').click();
    await button(page, 'Intră în cont').waitFor();
    await goHome(page);
    await see(page, 'Prima grilă');
    expect(await subjects.first().innerText()).toMatch(/^Biologie\s+3 capitole, 4 grile$/);
    expect(await page.evaluate(() => localStorage.getItem('grile-iasi-raft'))).toBeNull();
  });
  it('fără internet, pagina principală arată raftul de data trecută, iar cu sesiunea expirată, pe cel public', async () => {
    await book();
    const page = await inside();
    await goHome(page);
    await see(page, '1.203 grile');
    await page.unroute(server.host);
    await page.route(server.host, (route) => route.abort());
    await page.reload();
    await ready(page);
    await see(page, '1.203 grile');
    await page.getByRole('link', { name: /din contul tău/ }).click();
    // Biblioteca Supabase mai încearcă de câteva ori înainte să renunțe.
    await page.getByText('Nu pot ajunge la server. Verifică internetul.').first().waitFor({ timeout: 15_000 });
    await page.evaluate(() => localStorage.removeItem('grile-iasi-admin'));
    await page.goto(to('/'));
    await see(page, 'Prima grilă');
    expect((await title(page)).replace(/\s+/g, ' ')).toBe('Grile pentru admiterea la Medicină, UMF Iași.');
  });
  it('o grilă din fizică își arată desenul și fracțiile', async () => {
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    await server.db.owner(`with d as (insert into documents (title, rights, page_count, joined_at) values ('Fizica mea', 'privat', 1, now()) returning id) insert into questions (document_id, first_page, last_page, stem, options, subject, chapter, answer, answer_source, status, figure) select id, 1, 1, E'Curentul din figură este:\\nunde: R – rezistența.', array['{U|R}', '{R|U}', 'c', 'd', 'e'], 'Fizică', 'Curent continuu', 'A', 'document', 'de_verificat', 'data:image/png;base64,${png}' from d`);
    const page = await inside();
    await goHome(page);
    await page.getByRole('link', { name: /din contul tău/ }).click();
    await page.getByRole('link', { name: /Curent continuu/ }).click();
    await page.getByRole('heading', { level: 1, name: 'Curentul din figură este:', exact: true }).waitFor();
    await see(page, 'unde: R – rezistența.');
    await page.getByRole('radio', { name: 'U supra R' }).check({ force: true });
    expect(await page.getByAltText('Desenul grilei').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1);
    const [top, bottom] = await page.locator('label .frac').first().locator('> span:not(.sr-only)').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().top));
    expect(bottom - top).toBeGreaterThan(8);
  });
  it('grilele neverificate așteaptă, iar lista spune asta', async () => {
    await server.db.owner(`with d as (insert into documents (title, rights, page_count, joined_at) values ('Test nou', 'privat', 1, now()) returning id) insert into questions (document_id, first_page, last_page, stem, options, subject, chapter, answer, answer_source, status, warnings) select id, 1, 1, 'x?', '{a,b,c,d,e}', 'Biologie', 'Sângele', 'A', 'ai', 'de_verificat', '{Răspuns propus de AI}' from d`);
    const page = await inside();
    await link(page, 'Rezolvă').click();
    await see(page, 'Nicio grilă gata de rezolvat. Verifică și aprobă întâi câteva.');
    await page.getByRole('link', { name: 'Toate documentele' }).click();
    await see(page, 'Test nou');
  });
});

describe('pe telefon', () => {
  it('verifici o grilă cu degetul, fără să iasă ceva din ecran', async () => {
    const page = await inside(PHONE);
    await upload(page, ['Pagina unu', 'Pagina doi']);
    await see(page, '3 grile de verificat');
    await shot(page, 'telefon-documente');
    await button(page, 'Verifică grilele').tap();
    await page.getByAltText('Pagina 1 din document').waitFor();
    await page.waitForTimeout(300);
    await shot(page, 'telefon-verificare');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    for (const name of ['Aprobă', 'Respinge']) { const box = (await button(page, name).boundingBox())!; expect(box.height).toBeGreaterThanOrEqual(44); expect(box.y + box.height).toBeLessThanOrEqual(844); }
    await page.goBack();
    await see(page, '3 grile de verificat');
  });
});

describe('așezare și accesibilitate', () => {
  const sizes = { telefon: [[320, 568], [360, 740], [430, 932], [768, 1024]], calculator: [[1024, 640], [1366, 768], [1920, 1080]] } as const;
  const check = async (page: Page, touch: boolean) => {
    const found = (await violations(page)).map((v) => `accesibilitate: ${v}`);
    for (const [width, height] of touch ? sizes.telefon : sizes.calculator) { await page.setViewportSize({ width, height }); await page.waitForTimeout(80); found.push(...(await inspect(page, touch)).map((p) => `${width}×${height}: ${p}`)); }
    return found;
  };
  it.each([['telefon', PHONE], ['calculator', {}]] as const)('%s: intrarea, documentele și verificarea', async (name, options) => {
    const touch = name === 'telefon', page = await start({ ...options, reducedMotion: 'reduce' });
    expect(await check(page, touch)).toEqual([]);
    await signIn(page);
    await upload(page, ['unu', 'doi'], 'Scris de mine');
    await see(page, '3 grile de verificat');
    await page.getByLabel('Fișiere').setInputFiles({ name: 'Alt test.pdf', mimeType: 'application/pdf', buffer: pdf(['x']) });
    await page.getByLabel('Cum se numește').waitFor();
    expect(await check(page, touch)).toEqual([]);
    await button(page, 'Verifică grilele').click();
    await button(page, 'Grila următoare').click();
    await page.getByAltText('Pagina 1 din document').waitFor();
    expect(await check(page, touch)).toEqual([]);
  });
});

describe('când ceva nu merge', () => {
  it('o pagină necitită se poate relua, iar pauza lungă se vede', async () => {
    reading[2] = new GroqError('Pagina este neclară.');
    const page = await inside();
    await upload(page, ['unu', 'doi']);
    await see(page, 'O pagină nu a putut fi citită.');
    reading[2] = new GroqError('Limita gratuită Groq pe ziua de azi s-a terminat. Continuă singur mai târziu.', 7200, true);
    await button(page, 'Încearcă din nou').click();
    await see(page, /Pauză până la \d{2}:\d{2}/);
    await see(page, 'Limita gratuită Groq pe ziua de azi s-a terminat.');
    // Pornesc cititorul pe calculator: pagina arată că se lucrează, nu că este pauză.
    await server.db.owner(`update worker set seen_at = now() where kind = 'calculator'`);
    // Pagina se uită din nou la fiecare 8 secunde.
    await page.getByText('Lucrează calculatorul tău').waitFor({ timeout: 15_000 });
    expect(await page.getByText(/Pauză până la/).count()).toBe(0);
  });
  it('când expiră sesiunea, spune asta în română', async () => {
    const page = await inside();
    await page.route('**/functions/v1/grile', (route) => route.fulfill({ status: route.request().method() === 'OPTIONS' ? 204 : 401, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: JSON.stringify({ code: 'INVALID_JWT', message: 'The JWT failed verification' }) }));
    await page.getByLabel('Fișiere').setInputFiles({ name: 'test.pdf', mimeType: 'application/pdf', buffer: pdf(['o pagina']) });
    await button(page, 'Încarcă').click();
    await see(page, 'Sesiunea a expirat. Intră din nou în cont.');
  });
  it('pozele cu două pagini de carte se taie în două, dacă nu alegi altfel', async () => {
    reading = { 1: { grile: [grila(1)], maiSunt: false, barem: [] }, 2: { grile: [grila(2)], maiSunt: false, barem: [] } };
    const page = await inside();
    await page.getByLabel('Fișiere').setInputFiles({ name: 'carte.pdf', mimeType: 'application/pdf', buffer: pdf(['stânga și dreapta'], [842, 595]) });
    await see(page, '2 pagini, gata de urcat.');
    await page.getByLabel('Pozele au câte două pagini de carte').uncheck();
    await see(page, '1 pagină, gata de urcat.');
    await page.getByLabel('Pozele au câte două pagini de carte').check();
    await button(page, 'Încarcă').click();
    await see(page, '2 grile de verificat');
    // Fiecare jumătate este acum mai înaltă decât lată.
    const sizes = await page.evaluate(async (all) => Promise.all(all.map(async (b) => { const p = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${b}`)).blob()); return p.height > p.width && p.height === 1800; })), [...server.images.values()].map((b) => b.toString('base64')));
    expect(sizes).toEqual([true, true]);
  });
  it('o carte scanată alb-negru, ca un fax, nu se urcă albă', async () => {
    reading = { 1: { grile: [grila(1)], maiSunt: false, barem: [] } };
    const page = await inside();
    await page.getByLabel('Fișiere').setInputFiles({ name: 'scanat.pdf', mimeType: 'application/pdf', buffer: scan() });
    await button(page, 'Încarcă').click();
    await see(page, '1 grilă de verificat');
    const grey = await page.evaluate(async (b) => { const p = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${b}`)).blob()), c = document.createElement('canvas').getContext('2d')!; c.canvas.width = p.width; c.canvas.height = p.height; c.drawImage(p, 0, 0); return [0.1, 0.5, 0.9].map((x) => c.getImageData(p.width * x, p.height / 2, 1, 1).data[0]); }, [...server.images.values()][0].toString('base64'));
    expect(grey.map((g) => (g < 60 ? 'negru' : g > 200 ? 'alb' : 'gri'))).toEqual(['alb', 'negru', 'alb']);
  });
  it('un fișier care nu este PDF sau poză este refuzat, iar un document se poate șterge', async () => {
    const page = await inside();
    await page.getByLabel('Fișiere').setInputFiles({ name: 'tema.docx', mimeType: 'application/msword', buffer: Buffer.from('x') });
    await see(page, '„tema.docx” nu este PDF sau poză.');
    await page.getByLabel('Fișiere').setInputFiles({ name: 'stricat.pdf', mimeType: 'application/pdf', buffer: Buffer.from('nu este pdf') });
    await see(page, '„stricat.pdf” nu poate fi deschis. Poate este stricat.');
    await upload(page, ['unu']);
    await see(page, '2 grile de verificat');
    page.once('dialog', (d) => { expect(d.message()).toContain('Nu se poate anula'); void d.accept(); });
    await button(page, 'Șterge „Test de admitere”').click();
    await see(page, 'Nu ai încărcat încă nimic.');
    expect([server.images.size, await server.db.as(server.db.admin, 'select id from questions')]).toEqual([0, []]);
  });
});
