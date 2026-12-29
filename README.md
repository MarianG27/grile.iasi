# Grile Iași

**[Deschide site-ul](https://mariang27.github.io/grile.iasi/)**

Site pentru rezolvarea grilelor de admitere la Medicină, UMF „Grigore T. Popa” Iași. Elevul alege materia sau capitolul, răspunde pe rând, verifică și află pe loc de ce.

Merge direct în browser, pe telefon, tabletă și calculator. Nu trebuie instalat nimic și nu trebuie cont: progresul se salvează în browserul fiecărui elev.

Proiect independent, fără legătură oficială cu universitatea. Cele zece grile incluse sunt demonstrative, scrise pentru acest site. Nu sunt subiecte de examen.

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
- Fiecare variantă greșită are `deCe`. Cea corectă nu, pentru că are `explicatie`.
- Indicii se scriu `H~2~O`, iar exponenții `Cu^2+^`.
- Grilele demonstrative au în plus `"demonstrativa": true`.
- Un capitol nou apare singur în site. Pentru o materie nouă, adaugi fișierul și îl treci în `src/lib/content.ts`. Culoarea ei se alege în `src/app/globals.css`, iar iconița în `src/components/icons.tsx`.

Site-ul se actualizează singur: când modificarea ajunge pe GitHub, grilele sunt verificate, iar versiunea nouă apare în câteva minute. Dacă o grilă este scrisă greșit, rămâne versiunea dinainte, iar în pagina **Actions** scrie care este problema.

Publică doar grile scrise de tine sau pentru care ai acordul autorului. Culegerile din librării au drepturi de autor.

## Pentru cine lucrează la cod

Ca să vezi o modificare înainte să o publici, ai nevoie de [Node.js](https://nodejs.org) 22.18 sau mai nou. Pe Windows, dublu clic pe `Porneste site-ul.bat`. Altfel:

```
npm ci
npm start
```

| Folder | Ce conține |
| --- | --- |
| `content/` | grilele, separate de aspectul site-ului |
| `src/lib/` | citirea grilelor, filtrele, progresul |
| `src/app/` | paginile: acasă, listă, rezolvare |
| `src/components/` | elementele vizuale; `player/` este modul de rezolvare |
| `tests/` | verificările pentru grile și pentru site |

Paginile se pregătesc dinainte, ca fișiere simple, deci site-ul merge pe orice găzduire, fără server. Culorile, literele și animațiile se schimbă dintr-un singur loc, `src/app/globals.css`.

| Comandă | Ce face |
| --- | --- |
| `npm run dev` | pornește site-ul pentru lucru, cu modificările vizibile imediat |
| `npm test` | verifică grilele și regulile site-ului, sub o secundă |
| `npm run build` | pregătește paginile în `out/` |
| `npm run test:site` | pregătește paginile și le verifică în Microsoft Edge, pe telefon, tabletă și calculator |
| `npm run typecheck`, `npm run lint` | verifică codul |

Alt browser pentru teste: `TEST_BROWSER=chrome npm run test:site`. Pe site-ul deja publicat: `SITE_URL=https://mariang27.github.io/grile.iasi npx vitest run --project site`.
