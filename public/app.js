'use strict';
const LIT = 'ABCDE';
const main = document.getElementById('continut');
const dialog = document.getElementById('dialog');
const el = (tag, prop = {}, ...copii) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(prop)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...copii.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return e;
};
const pune = (...x) => main.replaceChildren(...x.filter(Boolean));
const buton = (t, onclick, cls = '', extra = {}) => el('button', { type: 'button', class: `buton ${cls}`, onclick, ...extra }, t);

// ---------- Date și progres ----------
let SET = [], CAP = new Map(), GRILE = new Map(), ESTE_PUBLIC = false;
const depozit = {
  ia(k, implicit) { try { return JSON.parse(localStorage.getItem(`grile.${k}`)) ?? implicit; } catch { return implicit; } },
  pune(k, v) { try { localStorage.setItem(`grile.${k}`, JSON.stringify(v)); } catch { alert('Browserul nu mai are loc pentru salvarea progresului.'); } },
};
let progres = depozit.ia('progres', {});
let marcate = depozit.ia('marcate', {});
const stare = (g) => { const p = progres[g.id]; return !p ? '' : p === g.a ? 'c' : 'g'; };
const noteaza = (g, r) => { progres[g.id] = r; depozit.pune('progres', progres); };

async function incarca() {
  const r = await fetch('/api/grile');
  if (!r.ok) throw new Error('server');
  const d = await r.json();
  SET = d.seturi; ESTE_PUBLIC = d.public; CAP = new Map(); GRILE = new Map();
  for (const s of SET) for (const c of s.capitole) CAP.set(c.id, { ...c, materie: s.materie, grile: [] });
  for (const s of SET) for (const g of s.grile) { const c = CAP.get(g.ch); if (!c) continue; c.grile.push(g); GRILE.set(g.id, g); }
  document.getElementById('meniu-importa').hidden = ESTE_PUBLIC;
}

// Enunțurile de tip „1. … 2. … a. … b. …” se afișează pe rânduri separate.
function enunt(t) {
  const taie = (s, semne) => {
    const poz = []; let de = 0;
    for (const m of semne) { const x = new RegExp(`(^|[\\s;:,])${m}[.\\-]\\s?(?=\\S)`).exec(s.slice(de)); if (!x) break; const p = de + x.index + x[1].length; poz.push(p); de = p + 1; }
    return poz.length >= 2 ? [s.slice(0, poz[0]).trim(), ...poz.map((p, i) => s.slice(p, poz[i + 1]).trim())] : [s];
  };
  const [cap, ...cifre] = taie(t, Array.from({ length: 16 }, (_, i) => i + 1));
  if (!cifre.length) return [t];
  const linii = [...cifre.slice(0, -1), ...taie(cifre.at(-1), ['a', 'b', 'c', 'd', 'e'])].filter(Boolean);
  return [cap, el('ol', {}, linii.map((l) => el('li', {}, l)))];
}

// ---------- Pagini ----------
function acasa() {
  const toate = [...GRILE.values()]; const facute = toate.filter((g) => progres[g.id]); const bune = facute.filter((g) => stare(g) === 'c').length;
  const ultim = depozit.ia('ultim', null); const capUltim = ultim && CAP.get(ultim.cap);
  const materii = Map.groupBy ? Map.groupBy(CAP.values(), (c) => c.materie) : [...CAP.values()].reduce((m, c) => m.set(c.materie, [...(m.get(c.materie) || []), c]), new Map());
  pune(
    el('div', { class: 'intro' },
      el('h1', {}, 'Grile pentru admiterea la Medicină, Iași'),
      el('p', {}, facute.length ? `Ai rezolvat ${facute.length} din ${toate.length} grile, ${Math.round(bune / facute.length * 100)}% corect.` : `${toate.length} de grile, pe capitole. Fiecare bulă de mai jos este o grilă și se colorează după ce răspunzi.`),
      el('div', { class: 'rand' },
        capUltim ? el('a', { class: 'buton principal', href: `#/capitol/${ultim.cap}/${ultim.n}` }, `Continuă: ${capUltim.titlu}`) : el('a', { class: 'buton principal', href: `#/capitol/${[...CAP.keys()][0]}` }, 'Începe cu primul capitol'),
        el('a', { class: 'buton', href: '#/simulare' }, 'Simulare de examen'))),
    ...[...materii].map(([m, caps]) => el('section', { class: 'materie' }, el('h2', {}, m), caps.map((c, i) => {
      const f = c.grile.filter((g) => progres[g.id]).length; const b = c.grile.filter((g) => stare(g) === 'c').length;
      return el('a', { class: 'capitol', href: `#/capitol/${c.id}` },
        el('span', { class: 'nr' }, String(i + 1)), el('span', { class: 'nume' }, c.titlu),
        el('span', { class: 'puncte', 'aria-hidden': 'true' }, c.grile.map((g) => el('i', { class: stare(g) }))),
        el('span', { class: 'scor' }, f ? `${b} corecte din ${f}` : `${c.grile.length} grile`));
    }))));
}

let sesiune = null; // { titlu, grile, i, examen, rasp, sfarsit, cap }
let ceas = null;

function capitol(id, n) {
  const c = CAP.get(Number(id));
  if (!c) return negasit();
  const i = n ? c.grile.findIndex((g) => g.n === Number(n)) : c.grile.findIndex((g) => !progres[g.id]);
  sesiune = { titlu: c.titlu, grile: c.grile, i: Math.max(0, i), cap: c.id };
  lucru();
}

function greseli() {
  const g = [...GRILE.values()].filter((x) => stare(x) === 'g'); const m = [...GRILE.values()].filter((x) => marcate[x.id]);
  const incepe = (titlu, lista) => { for (const x of lista) delete progres[x.id]; depozit.pune('progres', progres); sesiune = { titlu, grile: lista, i: 0 }; lucru(); };
  pune(el('div', { class: 'intro' }, el('h1', {}, 'Greșeli și grile marcate'),
    el('p', {}, g.length || m.length ? 'La reluare, răspunsurile vechi se șterg, ca să le rezolvi din nou.' : 'Aici apar grilele la care ai greșit și cele pe care le marchezi în timpul lucrului.')),
  el('div', { class: 'rand' }, g.length > 0 && buton(`Reia greșelile (${g.length})`, () => incepe('Greșeli', g), 'principal'), m.length > 0 && buton(`Reia grilele marcate (${m.length})`, () => incepe('Grile marcate', m))),
  el('div', { class: 'rezultate' }, [...new Set([...g, ...m])].slice(0, 200).map(rezultat)));
}

const rezultat = (g) => el('a', { class: 'rezultat', href: `#/capitol/${g.ch}/${g.n}` }, g.q, el('small', {}, `${CAP.get(g.ch).titlu}, grila ${g.n}`));

function cauta() {
  const simplu = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const lista = el('div', { class: 'rezultate' }); const stareTxt = el('p', { class: 'gol', role: 'status' }, 'Scrie cel puțin 3 litere. Merge și fără diacritice.');
  const index = [...GRILE.values()].map((g) => [g, simplu([g.q, ...g.o].join(' '))]);
  const camp = el('input', { type: 'search', 'aria-label': 'Caută în grile', placeholder: 'De exemplu: nerv vag', style: 'width:min(30rem,100%)', oninput() {
    const cuv = simplu(camp.value).split(/\s+/).filter(Boolean);
    if (cuv.join('').length < 3) { lista.replaceChildren(); stareTxt.textContent = 'Scrie cel puțin 3 litere. Merge și fără diacritice.'; return; }
    const r = index.filter(([, t]) => cuv.every((c) => t.includes(c))).map(([g]) => g);
    stareTxt.textContent = r.length ? `${r.length} grile găsite${r.length > 100 ? ', sunt afișate primele 100' : ''}.` : 'Nicio grilă găsită. Încearcă un cuvânt mai scurt.';
    lista.replaceChildren(...r.slice(0, 100).map(rezultat));
  } });
  pune(el('div', { class: 'intro' }, el('h1', {}, 'Caută în grile'), camp, stareTxt), lista); camp.focus();
}

// ---------- Simulare ----------
const amesteca = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sigure = (materie) => [...GRILE.values()].filter((g) => CAP.get(g.ch).materie === materie && g.src !== 'ai' && !g.nota);

function simulare() {
  const activ = depozit.ia('examen', null); const istoric = depozit.ia('istoric', []);
  const bio = sigure('Biologie'), chim = sigure('Chimie organică');
  const incepe = (nb, nc, min) => {
    const ids = [...amesteca(bio).slice(0, nb), ...amesteca(chim).slice(0, nc)].map((g) => g.id);
    depozit.pune('examen', { ids, rasp: {}, i: 0, sfarsit: Date.now() + min * 60000 }); reiaExamen();
  };
  pune(el('div', { class: 'intro' }, el('h1', {}, 'Simulare de examen'),
    el('p', {}, 'Structura publicată de UMF Iași pentru 2025: 90 de întrebări în 3 ore, 72 de anatomie și fiziologie și 18 la alegere (aici, chimie organică). Verifică metodologia pentru anul tău. Răspunsurile corecte apar doar la final.')),
  el('div', { class: 'rand' }, activ && buton('Reia simularea începută', reiaExamen, 'principal'),
    buton('Examen complet: 90 de grile, 3 ore', () => incepe(72, 18, 180), activ ? '' : 'principal', { disabled: bio.length < 72 || chim.length < 18 }),
    buton('Test scurt: 20 de grile, 40 de minute', () => incepe(16, 4, 40), '', { disabled: bio.length + chim.length < 20 })),
  istoric.length > 0 && el('div', { class: 'tabel' }, el('table', {}, el('thead', {}, el('tr', {}, ['Data', 'Corecte', 'Nota estimată'].map((t) => el('th', {}, t)))),
    el('tbody', {}, istoric.slice(0, 20).map((h) => el('tr', {}, el('td', {}, new Date(h.t).toLocaleString('ro-RO', { dateStyle: 'medium', timeStyle: 'short' })), el('td', {}, `${h.c} din ${h.n}`), el('td', {}, h.nota.toFixed(2).replace('.', ','))))))));
}

function reiaExamen() {
  const x = depozit.ia('examen', null); if (!x) return simulare();
  const grile = x.ids.map((id) => GRILE.get(id)).filter(Boolean);
  sesiune = { titlu: 'Simulare', grile, i: Math.min(x.i, grile.length - 1), examen: true, rasp: x.rasp, sfarsit: x.sfarsit };
  if (Date.now() >= x.sfarsit) return incheieExamen(true);
  lucru();
}
const salveazaExamen = () => depozit.pune('examen', { ids: sesiune.grile.map((g) => g.id), rasp: sesiune.rasp, i: sesiune.i, sfarsit: sesiune.sfarsit });

function incheieExamen(timp) {
  const { grile, rasp } = sesiune; const fara = grile.filter((g) => !rasp[g.id]).length;
  if (!timp && fara && !confirm(`Ai ${fara} grile fără răspuns. Închei simularea?`)) return;
  clearInterval(ceas); const corecte = grile.filter((g) => rasp[g.id] === g.a); const nota = 1 + 9 * corecte.length / grile.length;
  for (const g of grile) if (rasp[g.id]) progres[g.id] = rasp[g.id];
  depozit.pune('progres', progres); depozit.pune('istoric', [{ t: Date.now(), c: corecte.length, n: grile.length, nota }, ...depozit.ia('istoric', [])].slice(0, 50)); localStorage.removeItem('grile.examen');
  const peCap = new Map(); for (const g of grile) { const v = peCap.get(g.ch) || [0, 0]; v[1]++; if (rasp[g.id] === g.a) v[0]++; peCap.set(g.ch, v); }
  sesiune = null;
  pune(el('div', { class: 'intro' }, el('h1', {}, timp ? 'Timpul a expirat' : 'Rezultatul simulării'), el('p', { class: 'scor-mare' }, nota.toFixed(2).replace('.', ',')),
    el('p', {}, `${corecte.length} corecte din ${grile.length}, ${fara} fără răspuns. Nota este orientativă, după formula 1 + 9 × corecte / total.`)),
  el('div', { class: 'rand' }, buton('Vezi toate grilele cu răspunsuri', () => { sesiune = { titlu: 'Corectarea simulării', grile, i: 0, arata: rasp }; lucru(); }, 'principal'), el('a', { class: 'buton', href: '#/greseli' }, 'Reia greșelile')),
  el('div', { class: 'tabel' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Capitol'), el('th', {}, 'Corecte'))), el('tbody', {}, [...peCap].sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).map(([c, [b, n]]) => el('tr', {}, el('td', {}, el('a', { href: `#/capitol/${c}` }, CAP.get(c).titlu)), el('td', {}, `${b} din ${n}`)))))));
  main.focus();
}

// ---------- Ecranul de lucru ----------
function mergi(i) {
  if (!sesiune || i < 0 || i >= sesiune.grile.length) return;
  sesiune.i = i; if (sesiune.examen) salveazaExamen();
  if (sesiune.cap) history.replaceState(null, '', `#/capitol/${sesiune.cap}/${sesiune.grile[i].n}`);
  lucru();
}

function alege(l) {
  const s = sesiune; if (!s) return; const g = s.grile[s.i]; if (LIT.indexOf(l) >= g.o.length) return;
  if (s.examen) { if (s.rasp[g.id] === l) delete s.rasp[g.id]; else s.rasp[g.id] = l; salveazaExamen(); return lucru(); }
  if (s.arata || progres[g.id]) return;
  noteaza(g, l); lucru();
}

function lucru() {
  const s = sesiune; const g = s.grile[s.i]; clearInterval(ceas);
  if (s.cap) depozit.pune('ultim', { cap: s.cap, n: g.n });
  const ales = s.examen ? s.rasp[g.id] : s.arata ? s.arata[g.id] : progres[g.id];
  const deschis = !s.examen && (Boolean(ales) || Boolean(s.arata));
  const timp = s.examen && el('span', { class: 'ceas', role: 'timer', 'aria-label': 'Timp rămas' });
  if (timp) {
    const bate = () => { const r = Math.max(0, Math.round((s.sfarsit - Date.now()) / 1000)); timp.textContent = `${Math.floor(r / 3600)}:${String(Math.floor(r / 60) % 60).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}`; if (!r) incheieExamen(true); };
    ceas = setInterval(bate, 1000); setTimeout(bate);
  }
  const verdict = deschis && el('p', { class: `verdict ${ales === g.a ? 'c' : 'g'}`, role: 'status' }, ales === g.a ? 'Corect.' : ales ? `Greșit. Răspunsul corect este ${g.a}.` : `Fără răspuns. Corect era ${g.a}.`, g.e ? ` ${g.e}` : '');
  const foaie = el('article', { class: 'foaie' },
    el('div', { class: 'enunt' }, enunt(g.q)),
    el('div', { class: 'variante' }, g.o.map((v, i) => {
      const l = LIT[i]; const cls = deschis ? (l === g.a ? 'corecta' : l === ales ? 'gresita' : '') : l === ales ? 'aleasa' : '';
      return el('button', { type: 'button', class: `varianta ${cls}`, disabled: deschis, 'aria-pressed': String(l === ales), onclick: () => alege(l) }, el('b', {}, l), el('span', {}, v));
    })),
    verdict,
    deschis && g.src === 'ai' && el('p', { class: 'nota' }, 'Răspuns neoficial: pagina din barem este tăiată în scanare, așa că răspunsul a fost dedus. Verifică-l în manual.'),
    deschis && g.nota && el('p', { class: 'nota' }, g.nota),
    el('div', { class: 'subsol' }, buton('Înapoi', () => mergi(s.i - 1), '', { disabled: s.i === 0 }),
      s.i < s.grile.length - 1 ? buton('Următoarea', () => mergi(s.i + 1), deschis || (s.examen && ales) ? 'principal' : '') : s.examen ? null : el('a', { class: 'buton principal', href: '#/' }, 'Înapoi la capitole')),
    el('div', { class: 'unelte' },
      buton(marcate[g.id] ? 'Scoate marcajul' : 'Marchează', () => { if (marcate[g.id]) delete marcate[g.id]; else marcate[g.id] = 1; depozit.pune('marcate', marcate); lucru(); }, 'simplu'),
      !s.examen && !s.arata && ales && buton('Rezolvă din nou', () => { delete progres[g.id]; depozit.pune('progres', progres); lucru(); }, 'simplu'),
      !ESTE_PUBLIC && !s.examen && g.img && buton('Vezi pagina din carte', () => arataPagina(g), 'simplu'),
      !ESTE_PUBLIC && !s.examen && buton('Corectează textul', () => editeaza(g), 'simplu')));
  pune(
    el('div', { class: 'cap-lucru' }, el('h1', {}, s.titlu), timp, el('span', { class: 'numar' }, `Grila ${s.i + 1} din ${s.grile.length}`), s.examen && buton('Încheie simularea', () => incheieExamen(false))),
    el('div', { class: 'lucru' },
      el('div', {}, foaie, el('div', { class: 'harta', 'aria-label': 'Toate grilele' }, s.grile.map((x, i) => el('button', { type: 'button', class: s.examen ? (s.rasp[x.id] ? 'r' : '') : s.arata ? (s.arata[x.id] === x.a ? 'c' : 'g') : stare(x), 'aria-label': `Grila ${i + 1}`, 'aria-current': i === s.i ? 'true' : null, onclick: () => mergi(i) }, String(i + 1))))),
      s.examen ? el('p', { class: 'gol' }, 'Asistentul AI este oprit în timpul simulării.') : panouAI(g, deschis ? ales || '-' : null)));
}

document.addEventListener('keydown', (e) => {
  if (!sesiune || dialog.open || e.ctrlKey || e.altKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toUpperCase();
  if (LIT.includes(k) && k.length === 1) alege(k);
  else if (/^[1-5]$/.test(k)) alege(LIT[k - 1]);
  else if (e.key === 'ArrowRight' || (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A')) mergi(sesiune.i + 1);
  else if (e.key === 'ArrowLeft') mergi(sesiune.i - 1);
});

// ---------- Dialoguri ----------
const capDialog = (t) => el('div', { class: 'rand' }, el('h2', {}, t), buton('Închide', () => dialog.close()));
function arataPagina(g) {
  dialog.replaceChildren(capDialog(`Pagina ${g.pg.join('–')}, grila ${g.n}`), ...g.img.map((p) => el('img', { src: `/pagini/${p}.jpg`, alt: `Scanarea paginii din carte cu grila ${g.n}` })));
  dialog.showModal();
}
function editeaza(g) {
  const q = el('textarea', {}, g.q); const o = g.o.map((v) => el('textarea', { style: 'min-height:2.8rem' }, v));
  const a = el('select', {}, g.o.map((_, i) => el('option', { selected: LIT[i] === g.a }, LIT[i]))); const err = el('p', { role: 'alert' });
  dialog.replaceChildren(capDialog(`Corectează grila ${g.n}`), el('form', { class: 'formular', onsubmit: async (e) => {
    e.preventDefault();
    const r = await trimite('/api/corectura', { id: g.id, grila: { q: q.value, o: o.map((x) => x.value), a: a.value } });
    if (r.eroare) { err.textContent = r.eroare; return; }
    Object.assign(g, { q: q.value.trim(), o: o.map((x) => x.value.trim()), a: a.value }); dialog.close(); lucru();
  } }, el('label', {}, 'Enunț', q), o.map((x, i) => el('label', {}, `Varianta ${LIT[i]}`, x)), el('label', {}, 'Răspuns corect', a), err, el('div', {}, el('button', { class: 'buton principal' }, 'Salvează corectura'))));
  dialog.showModal();
}
async function trimite(url, d) {
  try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }); return await r.json(); }
  catch { return { eroare: 'Serverul site-ului nu răspunde. Verifică dacă fereastra lui mai este deschisă.' }; }
}

// ---------- Asistentul AI ----------
const discutii = new Map(); let cerere = null;
function panouAI(g, raspuns, larg) {
  const cheie = g ? g.id : 'general'; if (!discutii.has(cheie)) discutii.set(cheie, []);
  const istoric = discutii.get(cheie);
  const zona = el('div', { class: 'mesaje', 'aria-live': 'polite' }); const info = el('p', {}, 'Se verifică Llama…');
  const camp = el('input', { type: 'text', 'aria-label': 'Întrebarea ta', placeholder: 'Scrie o întrebare', maxlength: 1500 });
  const trimiteBtn = el('button', { class: 'buton principal' }, 'Trimite');
  const arata = (rol, t) => { const m = el('div', { class: `mesaj ${rol}` }, t.replace(/\*\*/g, '')); zona.append(m); zona.scrollTop = zona.scrollHeight; return m; };
  if (istoric.length) istoric.forEach((m) => arata(m.role, m.content));
  else arata('gol', g ? (raspuns ? 'Cere o explicație pentru această grilă.' : 'Până răspunzi, AI-ul îți dă doar indicii, fără soluție.') : 'Întreabă orice din materia de admitere. De exemplu: „Explică-mi pe scurt potențialul de acțiune.”');
  async function intreaba(t) {
    if (!t.trim() || trimiteBtn.disabled) return;
    if (!istoric.length) zona.replaceChildren();
    istoric.push({ role: 'user', content: t }); arata('user', t); const m = arata('assistant', 'Se gândește…'); trimiteBtn.disabled = true;
    cerere?.abort(); const c = cerere = new AbortController(); let tot = '';
    try {
      const r = await fetch('/api/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: c.signal, body: JSON.stringify({ grila: g, raspuns, mesaje: istoric }) });
      if (!r.ok) throw new Error((await r.json()).eroare);
      const cit = r.body.getReader(); const dec = new TextDecoder();
      for (;;) { const { done, value } = await cit.read(); if (done) break; tot += dec.decode(value, { stream: true }); const jos = zona.scrollHeight - zona.scrollTop - zona.clientHeight < 60; m.textContent = tot.replace(/\*\*/g, ''); if (jos) zona.scrollTop = zona.scrollHeight; }
      if (!tot.trim()) throw new Error('AI-ul nu a răspuns nimic. Mai încearcă o dată.');
      istoric.push({ role: 'assistant', content: tot });
    } catch (e) {
      istoric.pop(); if (e.name === 'AbortError') m.remove(); else { m.className = 'mesaj eroare'; m.textContent = e.message || 'AI-ul nu este disponibil.'; }
    } finally { trimiteBtn.disabled = false; }
  }
  const sugestii = !g ? [] : raspuns ? [['Explică răspunsul', `Explică pe scurt de ce răspunsul corect este ${g.a}.`], ...(raspuns !== g.a && raspuns !== '-' ? [['De ce am greșit?', `Eu am ales ${raspuns}. De ce nu este bine?`]] : [['Celelalte variante', 'Explică pe scurt fiecare dintre celelalte variante.']])] : [['Dă-mi un indiciu', 'Dă-mi un indiciu pentru această grilă, fără să-mi spui răspunsul.']];
  fetch('/api/ai/stare').then((r) => r.json()).then((s) => { info.textContent = !s.pornit ? 'Ollama nu este pornit. Deschide aplicația Ollama.' : !s.instalat ? `Lipsește modelul. Rulează: ollama pull ${s.model}` : 'Llama, pe laptopul tău. Poate greși: verifică în manual.'; }).catch(() => { info.textContent = 'Serverul nu răspunde.'; });
  return el('aside', { class: `ai ${larg ? 'larg' : ''}`, 'aria-label': 'Asistent AI' }, el('header', {}, el('h2', {}, 'Asistent AI'), info), zona,
    g && el('div', { class: 'rapide' }, sugestii.map(([t, i]) => buton(t, () => intreaba(i))), buton('Grilă nouă', (e) => grilaNoua(g, e.currentTarget))),
    el('form', { onsubmit: (e) => { e.preventDefault(); const t = camp.value; camp.value = ''; intreaba(t); } }, camp, trimiteBtn));
}

async function grilaNoua(g, b) {
  b.disabled = true; b.textContent = 'Se scrie…';
  const n = await trimite('/api/ai/grila', { capitol: CAP.get(g.ch).titlu, grila: g });
  b.disabled = false; b.textContent = 'Grilă nouă';
  if (!b.isConnected) return;
  if (n.eroare) return alert(n.eroare);
  const v = el('p', { role: 'status' });
  const var_ = n.o.map((t, i) => el('button', { type: 'button', class: 'varianta', onclick: () => { var_.forEach((x, j) => { x.disabled = true; if (LIT[j] === n.a) x.classList.add('corecta'); else if (j === i) x.classList.add('gresita'); }); v.className = `verdict ${LIT[i] === n.a ? 'c' : 'g'}`; v.textContent = `${LIT[i] === n.a ? 'Corect.' : `Greșit. AI-ul a indicat ${n.a}.`} ${n.e}`; } }, el('b', {}, LIT[i]), el('span', {}, t)));
  dialog.replaceChildren(capDialog('Grilă scrisă de AI'), el('p', { class: 'nota' }, 'Grila și răspunsul sunt generate de Llama și nu au fost verificate. Nu se salvează în progres.'), el('div', { class: 'enunt' }, n.q), el('div', { class: 'variante' }, var_), v);
  dialog.showModal();
}

// ---------- Import ----------
function citesteText(t) {
  const grile = []; let g = null; const gata = () => { if (g) grile.push(g); g = null; };
  for (const linie of t.replace(/\r/g, '').split('\n').map((x) => x.trim()).filter(Boolean)) {
    let m;
    if ((m = linie.match(/^(?:r[ăa]spuns(?:ul)?(?: corect)?|corect|r)\s*[:.\-]\s*([A-E])\b/i))) { if (g) { g.a = m[1].toUpperCase(); gata(); } }
    else if ((m = linie.match(/^([A-Ea-e])\s*[.)]\s*(.+)$/)) && g && LIT[g.o.length] === m[1].toUpperCase()) g.o.push(m[2]);
    else if ((m = linie.match(/^\d+\s*[.)]\s*(.+)$/)) && (!g || g.o.length >= 2)) { gata(); g = { q: m[1], o: [], a: null }; }
    else if (g) { if (g.o.length) g.o[g.o.length - 1] += ` ${linie}`; else g.q += ` ${linie}`; }
  }
  gata(); return grile;
}
function importa() {
  const titlu = el('input', { type: 'text', required: true, maxlength: 120, placeholder: 'De exemplu: Simulare martie' }); const zona = el('textarea', { style: 'min-height:16rem', placeholder: '1. Care os este lung?\nA. femurul\nB. sternul\nC. rotula\nD. omoplatul\nE. calcaneul\nRăspuns: A' });
  const mesaj = el('p', { role: 'status' });
  const f = el('input', { type: 'file', accept: '.txt,text/plain', onchange: async () => { if (f.files[0]) { zona.value = await f.files[0].text(); if (!titlu.value) titlu.value = f.files[0].name.replace(/\.txt$/i, ''); } } });
  pune(el('div', { class: 'intro' }, el('h1', {}, 'Importă grile'), el('p', {}, 'Lipește textul din Word sau PDF, ori alege un fișier .txt. Fiecare grilă are nevoie de număr, variante A–E și un rând „Răspuns: X”. Importurile rămân doar pe acest calculator.')),
    el('form', { class: 'formular', onsubmit: async (e) => {
      e.preventDefault(); const g = citesteText(zona.value); const fara = g.filter((x) => !x.a || x.o.length < 2);
      if (!g.length) { mesaj.textContent = 'Nu am recunoscut nicio grilă. Verifică să înceapă cu „1.” și să aibă variante „A.”, „B.”…'; return; }
      if (fara.length) { mesaj.textContent = `${fara.length} din ${g.length} grile nu au răspuns sau variante. Prima: „${fara[0].q.slice(0, 80)}”. Nu am importat nimic.`; return; }
      const r = await trimite('/api/import', { titlu: titlu.value, grile: g }); if (r.eroare) { mesaj.textContent = r.eroare; return; }
      await incarca(); location.hash = `#/capitol/${r.capitol}`;
    } }, el('label', {}, 'Numele capitolului', titlu), el('label', {}, 'Fișier .txt (opțional)', f), el('label', {}, 'Textul grilelor', zona), mesaj, el('div', {}, el('button', { class: 'buton principal' }, 'Importă'))));
}

// ---------- Navigare ----------
const negasit = () => pune(el('div', { class: 'intro' }, el('h1', {}, 'Pagina nu există'), el('a', { href: '#/' }, 'Înapoi la capitole')));
function ruta() {
  clearInterval(ceas); cerere?.abort(); if (dialog.open) dialog.close(); sesiune = null;
  const [, p = '', a, b] = location.hash.split('/');
  ({ '': acasa, capitol: () => capitol(a, b), simulare, greseli, cauta, importa: ESTE_PUBLIC ? negasit : importa, ai: () => pune(el('div', { class: 'intro' }, el('h1', {}, 'Întreabă AI')), panouAI(null, null, true)) }[p] || negasit)();
  for (const l of document.querySelectorAll('.bara nav a')) if (l.getAttribute('href') === `#/${p}` || (p === 'capitol' && l.getAttribute('href') === '#/')) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current');
  scrollTo(0, 0);
}
incarca().then(() => { addEventListener('hashchange', ruta); ruta(); }).catch(() => pune(el('p', { class: 'gol' }, 'Nu am putut încărca grilele. Verifică dacă serverul este pornit, apoi reîncarcă pagina.')));
