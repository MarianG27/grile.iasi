// Server local pentru site-ul de grile. Nu are nevoie de pachete instalate, doar de Node.js.
// Setări opționale (variabile de mediu):
//   PORT        portul site-ului (implicit 3000)
//   OLLAMA_URL  adresa Ollama (implicit http://127.0.0.1:11434)
//   AI_MODEL    modelul folosit (implicit llama3.1:8b)
//   PUBLIC=1    ascunde seturile marcate "privat" (culegerile cu drepturi de autor) și oprește editarea
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const PORT = Number(process.env.PORT) || 3000;
const OLLAMA = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const MODEL = process.env.AI_MODEL || 'llama3.1:8b';
const PUBLIC = process.env.PUBLIC === '1';
const ROOT = __dirname;
const DATE = path.join(ROOT, 'date');
const CORECTURI = path.join(DATE, 'corecturi.json');
const TIP = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
};

const citeste = (f, implicit) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return implicit; throw e; } };

function incarcaGrile() {
  const corecturi = PUBLIC ? {} : citeste(CORECTURI, {});
  const seturi = [];
  for (const nume of fs.readdirSync(DATE).filter((f) => f.endsWith('.json') && f !== 'corecturi.json').sort()) {
    let set;
    try { set = citeste(path.join(DATE, nume)); } catch (e) { console.error(`Fișier ignorat, JSON invalid: ${nume} (${e.message})`); continue; }
    if (!set || !Array.isArray(set.grile) || !Array.isArray(set.capitole)) { console.error(`Fișier ignorat, lipsesc "capitole" sau "grile": ${nume}`); continue; }
    if (PUBLIC && set.privat) continue;
    set.fisier = nume;
    set.grile = set.grile.map((g) => (corecturi[g.id] ? { ...g, ...corecturi[g.id], corectata: true } : g));
    seturi.push(set);
  }
  const ordine = (s) => ['Biologie', 'Chimie organică'].indexOf(s.materie) >>> 0;
  return seturi.sort((a, b) => ordine(a) - ordine(b));
}

const json = (res, cod, obiect) => { res.writeHead(cod, { 'Content-Type': TIP['.json'], 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obiect)); };

function corp(req, limita = 2_000_000) {
  return new Promise((ok, nu) => {
    const buc = []; let n = 0;
    req.on('data', (b) => { n += b.length; if (n > limita) { nu(Object.assign(new Error('Conținut prea mare'), { cod: 413 })); req.destroy(); } else buc.push(b); });
    req.on('end', () => { try { ok(JSON.parse(Buffer.concat(buc).toString('utf8') || '{}')); } catch { nu(Object.assign(new Error('JSON invalid'), { cod: 400 })); } });
    req.on('error', nu);
  });
}

const text = (v, max) => String(v ?? '').slice(0, max);

function valideazaGrila(g) {
  if (!g || typeof g.q !== 'string' || !g.q.trim()) return 'lipsește enunțul';
  if (!Array.isArray(g.o) || g.o.length < 2 || g.o.length > 5 || g.o.some((x) => typeof x !== 'string' || !x.trim())) return 'trebuie 2–5 variante completate';
  if (typeof g.a !== 'string' || !'ABCDE'.slice(0, g.o.length).includes(g.a) || g.a.length !== 1) return 'răspunsul trebuie să fie o literă dintre variante';
  return null;
}

// ---------- Llama (prin Ollama) ----------
const SISTEM = `Ești un profesor care pregătește elevi pentru admiterea la Medicină la UMF „Grigore T. Popa” Iași.
Te adresezi direct elevului, cu „tu”. Răspunzi numai în limba română corectă, cu diacritice, clar și concis (cel mult 150 de cuvinte, dacă nu ți se cere altfel).
Te bazezi pe nivelul manualului de anatomie și fiziologie Barron's și pe manualele de chimie de liceu.
Dacă nu ești sigur de o informație, spui explicit că nu ești sigur și recomanzi verificarea în manual. Nu inventezi cifre, pagini sau surse. Explici în 2–5 propoziții, doar cu noțiuni din grilă și din manual, fără detalii suplimentare de care nu ești sigur.`;

// Traduce grila în fapte simple (ce e adevărat și ce e fals), fiindcă modelul se încurcă la „EXCEPȚIE”, „FALS” și la combinații.
function descifreaza(g) {
  const i = 'ABCDE'.indexOf(g.a); const q = String(g.q || ''); const o = (g.o || []).map(String);
  if (i < 0 || !o[i]) return '';
  const inversat = /\bfalse\b.*EXCEP/i.test(q); const exceptie = /EXCEP/.test(q) && !inversat; const fals = !inversat && /FALS/.test(q);
  const combinatii = o.every((v) => /^(toate|(doar\s*)?\d)/i.test(v) && v.length < 40);
  if (combinatii) {
    const af = []; let de = 0;
    for (let n = 1; n <= 16; n++) { const m = new RegExp(`(^|[\\s;:,])${n}[.\\-]\\s?(?=\\S)`).exec(q.slice(de)); if (!m) break; af.push(de + m.index + m[1].length); de = af.at(-1) + 1; }
    if (af.length < 2 || /[;\s]a[.)]\s/.test(q.slice(af.at(-1)))) return '';
    const texte = af.map((p, k) => q.slice(p, af[k + 1]).replace(/^\d+[.\-]\s?/, '').replace(/[;,.\s]+$/, ''));
    const alese = /^toate/i.test(o[i]) ? texte.map((_, k) => k + 1) : (o[i].match(/\d+/g) || []).map(Number);
    const lista = (cond) => texte.map((t, k) => (cond(k + 1) ? `- (${k + 1}) ${t}` : '')).filter(Boolean).join('\n') || '- niciuna';
    const [da, nu] = fals ? ['FALSE', 'ADEVĂRATE'] : ['ADEVĂRATE', 'FALSE'];
    return `Conform baremului, afirmațiile ${da} sunt:\n${lista((n) => alese.includes(n))}\nAfirmațiile ${nu} sunt:\n${lista((n) => !alese.includes(n))}\nVariantele A–E sunt doar combinații de numere. Explică ce este greșit concret în afirmațiile FALSE.`;
  }
  const rest = o.map((v, k) => (k === i ? '' : `- ${'ABCDE'[k]}. ${v}`)).filter(Boolean).join('\n');
  if (exceptie || fals) return `Se caută afirmația care NU este adevărată (excepția). Conform baremului:\nNU este adevărat / nu se potrivește: ${g.a}. ${o[i]}\nSunt adevărate / se potrivesc:\n${rest}\nExplică ce este greșit în ${g.a} și care este forma corectă.`;
  if (/\bNU\b/.test(q)) return `Întrebarea este negativă. Conform baremului, ${g.a} (${o[i]}) este cea căreia i se aplică „NU”; celelalte variante se potrivesc.`;
  return `Conform baremului, corect este: ${g.a}. ${o[i]}\nNu sunt corecte:\n${rest}`;
}

function mesajeAI(d) {
  const g = d.grila;
  const m = [{ role: 'system', content: SISTEM }];
  if (g) {
    const variante = (g.o || []).slice(0, 5).map((v, i) => `${'ABCDE'[i]}. ${text(v, 600)}`).join('\n');
    let context = `Grila la care lucrează elevul:\n${text(g.q, 2000)}\n${variante}`;
    // Înainte de răspuns, modelul nu primește soluția, ca să nu o dezvăluie.
    if (d.raspuns) {
      context += `\n\nRăspunsul din barem: ${text(g.a, 1)}. Elevul a ales: ${text(d.raspuns, 1)}.\n${text(descifreaza(g), 5000)}`;
      if (g.e) context += `\nExplicație verificată, pe care o folosești: ${text(g.e, 600)}`;
      if (g.nota) context += `\nObservație: ${text(g.nota, 400)}`;
      context += '\nPornește de la barem. Dacă ți se pare că baremul e greșit, spune asta deschis, fără să forțezi o justificare.';
    } else {
      context += '\n\nElevul NU a răspuns încă. Nu spune care variantă este corectă și nu elimina variante; explică doar noțiunile de care are nevoie.';
    }
    m.push({ role: 'system', content: context });
  }
  for (const x of (Array.isArray(d.mesaje) ? d.mesaje : []).slice(-10)) {
    if (x && (x.role === 'user' || x.role === 'assistant')) m.push({ role: x.role, content: text(x.content, 4000) });
  }
  return m;
}

async function stareAI() {
  try {
    const r = await fetch(`${OLLAMA}/api/tags`, { signal: AbortSignal.timeout(2500) });
    const modele = ((await r.json()).models || []).map((x) => x.name);
    return { pornit: true, model: MODEL, instalat: modele.some((n) => n === MODEL || n === `${MODEL}:latest`) };
  } catch { return { pornit: false, model: MODEL, instalat: false }; }
}

async function chatAI(req, res) {
  const d = await corp(req, 200_000);
  const opreste = new AbortController();
  res.on('close', () => opreste.abort());
  let r;
  try {
    r = await fetch(`${OLLAMA}/api/chat`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: opreste.signal,
      body: JSON.stringify({ model: MODEL, stream: true, keep_alive: '30m', messages: mesajeAI(d), options: { temperature: 0.2, num_ctx: 8192, num_predict: 700 } }),
    });
  } catch { if (!res.destroyed) json(res, 503, { eroare: 'Ollama nu răspunde. Pornește aplicația Ollama și încearcă din nou.' }); return; }
  if (!r.ok) return json(res, 502, { eroare: r.status === 404 ? `Modelul ${MODEL} nu este descărcat.` : `Ollama a răspuns cu eroarea ${r.status}.` });
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
  let rest = '';
  const decod = new TextDecoder();
  try {
    for await (const b of r.body) {
      rest += decod.decode(b, { stream: true });
      const linii = rest.split('\n'); rest = linii.pop();
      for (const l of linii) if (l.trim()) { const p = JSON.parse(l); if (p.message?.content) res.write(p.message.content); }
    }
  } catch (e) { if (!res.destroyed) res.write('\n\n[Răspunsul s-a întrerupt.]'); }
  res.end();
}

async function grilaNouaAI(req, res) {
  const d = await corp(req, 50_000);
  const model = d.grila ? `Grila model:\n${text(d.grila.q, 1500)}\n${(d.grila.o || []).map((v, i) => `${'ABCDE'[i]}. ${text(v, 400)}`).join('\n')}\nRăspuns: ${text(d.grila.a, 1)}` : '';
  const schema = {
    type: 'object', required: ['explicatie', 'intrebare', 'corect', 'gresite'],
    properties: { explicatie: { type: 'string' }, intrebare: { type: 'string' }, corect: { type: 'string' }, gresite: { type: 'array', items: { type: 'string' }, minItems: 4, maxItems: 4 } },
  };
  let r;
  try {
    r = await fetch(`${OLLAMA}/api/chat`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(120_000),
      body: JSON.stringify({
        model: MODEL, stream: false, format: schema, keep_alive: '30m', options: { temperature: 0.7, num_ctx: 8192, num_predict: 700 },
        messages: [{ role: 'system', content: SISTEM }, { role: 'user', content: `Capitol: ${text(d.capitol, 200)}.\n${model}\n\nScrie o grilă NOUĂ, cu alt conținut decât modelul, din același capitol. Întâi scrie explicația (faptul corect, 1–2 propoziții), apoi întrebarea directă, răspunsul corect scurt și exact 4 variante greșite, clar false dar plauzibile. Nu folosi litere în fața variantelor.` }],
      }),
    });
    if (!r.ok) return json(res, 502, { eroare: `Ollama a răspuns cu eroarea ${r.status}.` });
    const x = JSON.parse((await r.json()).message.content);
    const curat = (s) => String(s).replace(/^[A-E][.)]\s+/, '').trim();
    const o = x.gresite.slice(0, 4).map(curat); const poz = Math.floor(Math.random() * 5); o.splice(poz, 0, curat(x.corect));
    if (new Set(o.map((v) => v.toLowerCase())).size !== 5) return json(res, 422, { eroare: 'AI-ul a repetat o variantă. Mai încearcă o dată.' });
    const g = { q: x.intrebare, o, a: 'ABCDE'[poz], e: x.explicatie };
    const gresit = valideazaGrila(g);
    return gresit ? json(res, 422, { eroare: `AI-ul a scris o grilă incompletă (${gresit}). Mai încearcă o dată.` }) : json(res, 200, g);
  } catch (e) { return json(res, 503, { eroare: e.name === 'TimeoutError' ? 'AI-ul a răspuns prea greu. Mai încearcă o dată.' : 'AI-ul nu a putut scrie grila. Verifică dacă Ollama este pornit.' }); }
}

// ---------- Editare și import ----------
async function salveazaCorectura(req, res) {
  const { id, grila } = await corp(req);
  if (typeof id !== 'string' || !incarcaGrile().some((s) => s.grile.some((g) => g.id === id))) return json(res, 404, { eroare: 'Grila nu există.' });
  const gresit = valideazaGrila(grila);
  if (gresit) return json(res, 400, { eroare: `Nu am salvat: ${gresit}.` });
  const toate = citeste(CORECTURI, {});
  toate[id] = { q: grila.q.trim(), o: grila.o.map((x) => x.trim()), a: grila.a };
  fs.writeFileSync(`${CORECTURI}.tmp`, JSON.stringify(toate, null, 1));
  fs.renameSync(`${CORECTURI}.tmp`, CORECTURI);
  return json(res, 200, { ok: true });
}

async function importa(req, res) {
  const d = await corp(req, 10_000_000);
  if (!Array.isArray(d.grile) || !d.grile.length) return json(res, 400, { eroare: 'Nu am găsit nicio grilă de importat.' });
  for (const [i, g] of d.grile.entries()) { const e = valideazaGrila(g); if (e) return json(res, 400, { eroare: `Grila ${i + 1}: ${e}.` }); }
  const stamp = Date.now();
  const titlu = text(d.titlu, 120).trim() || 'Grile importate';
  const set = {
    titlu, privat: true, materie: text(d.materie, 60).trim() || 'Importate', capitole: [{ id: stamp, titlu }],
    grile: d.grile.map((g, i) => ({ id: `imp-${stamp}-${i + 1}`, ch: stamp, n: i + 1, q: g.q.trim(), o: g.o.map((x) => x.trim()), a: g.a, src: 'import' })),
  };
  fs.writeFileSync(path.join(DATE, `import-${stamp}.json`), JSON.stringify(set, null, 1));
  return json(res, 200, { ok: true, capitol: stamp, numar: set.grile.length });
}

// ---------- Rutare ----------
function fisier(res, baza, relativ) {
  const f = path.normalize(path.join(baza, relativ));
  if (!f.startsWith(baza + path.sep)) return json(res, 403, { eroare: 'Acces interzis' });
  fs.readFile(f, (e, b) => {
    if (e) return json(res, 404, { eroare: 'Nu există' });
    res.writeHead(200, { 'Content-Type': TIP[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    res.end(b);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const gazda = (req.headers.host || '').split(':')[0];
    if (!PUBLIC && !['localhost', '127.0.0.1'].includes(gazda)) return json(res, 403, { eroare: 'Site-ul rulează doar local.' });
    const cale = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (req.method === 'POST') {
      const origine = req.headers.origin;
      if (origine && new URL(origine).host !== req.headers.host) return json(res, 403, { eroare: 'Origine nepermisă' });
      if (!(req.headers['content-type'] || '').startsWith('application/json')) return json(res, 415, { eroare: 'Se acceptă doar JSON' });
      if (cale === '/api/ai/chat') return await chatAI(req, res);
      if (cale === '/api/ai/grila') return await grilaNouaAI(req, res);
      if (!PUBLIC && cale === '/api/corectura') return await salveazaCorectura(req, res);
      if (!PUBLIC && cale === '/api/import') return await importa(req, res);
      return json(res, 404, { eroare: 'Nu există' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { eroare: 'Metodă nepermisă' });
    if (cale === '/api/grile') return json(res, 200, { public: PUBLIC, seturi: incarcaGrile() });
    if (cale === '/api/ai/stare') return json(res, 200, await stareAI());
    const pagina = cale.match(/^\/pagini\/(\d{1,3})\.jpg$/);
    if (pagina && !PUBLIC) return fisier(res, path.join(DATE, 'pagini'), `${pagina[1]}.jpg`);
    return fisier(res, path.join(ROOT, 'public'), cale === '/' ? 'index.html' : cale);
  } catch (e) {
    if (!e.cod) console.error(e);
    if (!res.headersSent) json(res, e.cod || 500, { eroare: e.cod ? e.message : 'Eroare de server' }); else res.end();
  }
});

// Încarcă modelul în memorie, ca primul răspuns să nu dureze un minut.
async function incalzeste() {
  for (let i = 0; i < 20; i++) {
    const st = await stareAI();
    if (st.pornit && !st.instalat) return console.log(`AI: lipsește modelul. Rulează: ollama pull ${MODEL}`);
    if (st.pornit) {
      try { await (await fetch(`${OLLAMA}/api/generate`, { method: 'POST', body: JSON.stringify({ model: MODEL, keep_alive: '30m', options: { num_ctx: 8192 } }) })).text(); console.log('AI: Llama este gata.'); } catch (e) { console.error('AI: modelul nu s-a încărcat:', e.message); }
      return;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
}

async function pornesteOllama() {
  if (!OLLAMA.includes('127.0.0.1') || (await stareAI()).pornit) return incalzeste();
  const exe = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Ollama', 'ollama.exe');
  if (!fs.existsSync(exe)) return console.log('AI: Ollama nu este instalat. Grilele merg și fără el.');
  spawn(exe, ['serve'], { detached: true, stdio: 'ignore', windowsHide: true }).on('error', (e) => console.error('AI: nu am putut porni Ollama:', e.message)).unref();
  return incalzeste();
}

server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Portul ${PORT} este ocupat. Site-ul e probabil deja pornit: http://localhost:${PORT}` : e); process.exit(1); });
server.listen(PORT, PUBLIC ? '0.0.0.0' : '127.0.0.1', () => {
  const s = incarcaGrile();
  console.log(`Site pornit: http://localhost:${PORT}  (${s.reduce((n, x) => n + x.grile.length, 0)} grile)`);
  console.log('Lasă fereastra deschisă cât folosești site-ul. Pentru oprire: Ctrl+C.');
  pornesteOllama();
});
