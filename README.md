# Grile Iași

**[Deschide site-ul](https://mariang27.github.io/grile.iasi/)**

Site pentru rezolvarea grilelor de admitere la Medicină, UMF „Grigore T. Popa” Iași. Elevul lucrează în două feluri:

- **Pe capitole.** Alege materia și capitolul, vede toate grilele lui pe o foaie, răspunde pe rând și află pe loc răspunsul corect.
- **Test de admitere.** 78 de grile din toate capitolele, cu ceas: două minute de grilă, ca la examen. Scorul, greșelile și capitolele de repetat apar la sfârșit.

Cu „Copiază grila” orice grilă rezolvată se poate lipi într-un AI, ca să o explice.

Merge direct în browser, pe telefon, tabletă și calculator. Nu trebuie instalat nimic și nu trebuie cont: progresul se salvează în browserul fiecărui elev. Cine intră cu Google îl are pe orice dispozitiv.

Pagina **Statistici** arată cât ai lucrat, cât de bine, câte zile la rând, scorurile testelor și cum merge fiecare capitol.

Proiect independent, fără legătură oficială cu universitatea. Grilele sunt scrise pentru acest site și nu sunt subiecte de examen. Cele de biologie urmează manualul „Anatomie și fiziologie umană pentru admitere la facultățile de medicină” (B. Krumhardt, I. E. Alcamo, 2022): enunțurile și variantele sunt noi, iar sub fiecare grilă scrie pagina la care se găsește răspunsul. La chimie și la fizică sunt, deocamdată, câte trei grile demonstrative.

## Cum adaugi grile

Grilele stau în `content/`, câte un fișier pentru fiecare materie. Adaugi o grilă în lista `grile` a capitolului ei:

```json
{
  "id": "bio-005",
  "enunt": "Nefronul este unitatea structurală și funcțională a:",
  "variante": [
    { "text": "rinichiului" },
    { "text": "ficatului", "deCe": "Unitatea ficatului este lobulul hepatic." },
    { "text": "plămânului", "deCe": "Schimbul de gaze are loc în alveole." },
    { "text": "splinei", "deCe": "Splina este formată din pulpă roșie și pulpă albă." },
    { "text": "pancreasului", "deCe": "Pancreasul are acini și insule Langerhans." }
  ],
  "corect": "A",
  "explicatie": "Fiecare rinichi are aproximativ un milion de nefroni, care filtrează sângele și formează urina."
}
```

- `id` este unic și nu se schimbă, pentru că progresul elevilor este legat de el.
- Fiecare variantă greșită are `deCe`. Cea corectă nu, pentru că are `explicatie`. Site-ul nu le arată deocamdată.
- Indicii se scriu `H~2~O`, exponenții `Cu^2+^`, iar fracțiile `{U|R}`.
- Un desen se pune la `desen`, ca imagine mică scrisă în text: `data:image/png;base64,…`.
- Grilele demonstrative au în plus `"demonstrativa": true`. Se văd numai la materiile care nu au încă altele.
- Un capitol nou apare singur în site. Pentru o materie nouă, adaugi fișierul și îl treci în `src/lib/content.ts`. Culoarea ei se alege în `src/app/globals.css`, iar iconița în `src/components/icons.tsx`.

Grilele scrise după manualul de biologie stau în `content/manual/`, câte un fișier de capitol, o grilă pe rând. În loc de explicații au pagina din manual, la `loc`, iar sursa se scrie o singură dată, la începutul fișierului.

Testele de admitere se împart singure din grilele adevărate, în `src/lib/exam.ts`: fiecare are grile din toate capitolele, iar o grilă este într-un singur test. Când se adaugă grile, împărțirea se schimbă, iar `npm test` amintește să fie schimbat și numele sub care se salvează testele elevilor.

Site-ul se actualizează singur: când modificarea ajunge pe GitHub, grilele sunt verificate, iar versiunea nouă apare în câteva minute. Dacă o grilă este scrisă greșit, rămâne versiunea dinainte, iar în pagina **Actions** scrie care este problema.

Publică doar grile scrise de tine sau pentru care ai acordul autorului. Culegerile din librării au drepturi de autor.

## Conturile elevilor

Contul este facultativ și se face singur la prima intrare cu Google, fără parolă. În el se salvează răspunsurile și testele, cu data lor. Numele, emailul și poza vin de la Google. Ce se păstrează și cum se șterge scrie pe pagina `/confidentialitate/`.

- Răspunsurile se salvează întâi în browser, deci merge și fără internet. `src/lib/sync.ts` le trimite în cont și aduce ce s-a făcut pe alte dispozitive.
- Fiecare elev își vede numai rândurile lui. Regula este în baza de date, în `supabase/migrations/`, și este verificată de `npm run test:db`.
- Un răspuns dat nu se mai schimbă și nu se șterge când reiei grila. Statistica se calculează din tot istoricul, în `src/lib/stats.ts`.

Ca să pornești conturile, o singură dată:

1. În [Google Auth Platform](https://console.cloud.google.com/auth/overview), fă un proiect și completează numele aplicației și emailul de contact. La **Audience** alege **External**, apoi apasă **Publish app**.
2. La **Clients**, apasă **Create client**, alege **Web application** și, la **Authorized redirect URIs**, pune adresa paginii de cont, exact așa: `https://mariang27.github.io/grile.iasi/cont/`. Nu este nevoie de altă adresă sau de cheia secretă.
3. Pune „Client ID” pe GitHub, la **Settings → Secrets and variables → Actions → Variables**, cu numele `GOOGLE_CLIENT_ID`, și în `supabase/config.toml`, la `[auth.external.google]`. Este public.
4. Trimite baza și setările la Supabase, cu comenzile de la Administrarea.

Fără `GOOGLE_CLIENT_ID`, site-ul merge la fel, iar pagina arată doar statistica de pe dispozitiv.

## Administrarea

La `/admin`, administratorul încarcă un test sau o carte, ca PDF sau poze. AI-ul scoate grilele, le pune pe materii și capitole și propune răspunsul corect. Administratorul le compară cu pagina originală, le corectează, le aprobă și apasă „Publică pe site”.

Cu „Rezolvă”, administratorul lucrează din contul lui grilele unei cărți, pe capitole, ca pe site. Cât este intrat în cont, le găsește și pe pagina principală, lângă cele publice de la aceeași materie. Ceilalți vizitatori nu le văd, iar cele dintr-un document „Doar pentru mine” nu ajung niciodată publice.

- Contul, paginile și grilele neverificate stau într-un proiect Supabase, vizibile doar administratorului. Regulile sunt în `supabase/migrations/`.
- Cheile Groq și GitHub stau numai în Supabase, la **Edge Functions → Secrets**: `GROQ_API_KEY` și `GITHUB_TOKEN_SITE`.
- Citirea merge mai departe și cu pagina închisă: un ceas din baza de date cheamă funcția AI o dată pe minut, cât timp mai este ceva de lucru.
- Planul gratuit Groq citește vreo 50 de pagini pe zi. Fără limită, paginile le poate citi un calculator cu placă video de 8 GB: dublu clic pe `Porneste cititorul.bat`. Are nevoie de [Ollama](https://ollama.com), cu `qwen3.5:9b`, și de `CALCULATOR_PAROLA` în `.env.local`. Ia pagini din aceeași coadă, deci se poate opri oricând.
- Grilele dintr-un document marcat „Doar pentru mine” nu pot fi publicate. Regula este în baza de date.

Instalarea pe un proiect Supabase nou, o singură dată:

1. În `supabase/config.toml`, la `[db.vault]`, pune adresa proiectului.
2. Fă o cheie de acces numai pentru acel proiect, la [Account → Access Tokens](https://supabase.com/dashboard/account/tokens), pune-o în `.env.local` la `SUPABASE_ACCESS_TOKEN` și rulează, cu codul proiectului în loc de `COD`:

   ```
   npx supabase config push --remote=COD
   npx supabase db push --remote=COD
   npx supabase functions deploy grile --use-api --remote=COD
   ```

3. Pune cheile Groq și GitHub în Supabase, la **Edge Functions → Secrets**.
4. Intră o dată pe site cu Google. Apoi, în panoul Supabase, la **SQL Editor**, rulează comanda de mai jos, cu emailul tău. Niciun cont nu devine singur administrator.

   ```
   insert into public.admins (user_id) select id from auth.users where email = 'EMAIL';
   ```

5. Pe GitHub, la **Settings → Secrets and variables → Actions → Variables**, pune `SUPABASE_URL` și `SUPABASE_PUBLISHABLE_KEY`. Sunt publice, făcute să se vadă în site.

## Pentru cine lucrează la cod

Ca să vezi o modificare înainte să o publici, ai nevoie de [Node.js](https://nodejs.org) 22.18 sau mai nou. Pe Windows, dublu clic pe `Porneste site-ul.bat`. Altfel:

```
npm ci
npm start
```

| Folder | Ce conține |
| --- | --- |
| `content/` | grilele, separate de aspectul site-ului |
| `src/lib/` | citirea grilelor, progresul, statistica, regulile testului de admitere, legătura cu contul |
| `src/app/` | paginile: acasă, capitole, rezolvare, test, statistici și cont |
| `src/components/` | elementele vizuale; `player/` este ecranul unei grile, `exam/` testul de admitere, `stats/` statistica și contul |
| `supabase/` | baza de date, cu regulile conturilor, și funcția care citește documentele |
| `scripts/` | pornirea site-ului și cititorul care lucrează pe calculator |
| `content-local/` | grile din cărți cu drepturi rezervate, văzute doar pe site-ul pornit pe calculator; nu intră în Git |
| `tests/` | verificările pentru grile, site și administrare |

Paginile se pregătesc dinainte, ca fișiere simple, deci site-ul merge pe orice găzduire, fără server. Culorile, literele și animațiile se schimbă dintr-un singur loc, `src/app/globals.css`.

| Comandă | Ce face |
| --- | --- |
| `npm run dev` | pornește site-ul pentru lucru, cu modificările vizibile imediat |
| `npm test` | verifică grilele și regulile site-ului, sub o secundă |
| `npm run build` | pregătește paginile în `out/` |
| `npm run test:site` | verifică site-ul și administrarea în Microsoft Edge, pe telefon, tabletă și calculator, cu zece grile de probă |
| `npm run test:complet` | la fel, pe site-ul cu toate grilele publice, așa cum ajunge la elevi |
| `npm run test:db` | verifică baza de date și funcția de pe server a administrării |
| `npm run typecheck`, `npm run lint` | verifică codul |

Alt browser pentru teste: `TEST_BROWSER=chrome npm run test:site`. Pe site-ul deja publicat se verifică un singur fișier odată, altfel GitHub refuză cererile o vreme: `SITE_URL=https://mariang27.github.io/grile.iasi npx vitest run --project complet tests/complet/solve.test.ts`.
