// Administrarea, de la intrarea în cont până la publicare: pagina adevărată, baza de date adevărată, AI simulat.
import { beforeEach, describe, expect, it } from 'vitest';
import { GroqError, type Ask } from '../../supabase/functions/_shared/groq.ts';
import { inspect, violations } from './checks';
import { button, open, PHONE, see, to, withBrowser, type Page } from './helpers';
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
  let out = '%PDF-1.4\n'; const at = objects.map((o, i) => { const start = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return start; });
  const xref = out.length;
  return Buffer.from(`${out}xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((a) => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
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
