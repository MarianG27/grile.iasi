# Grile Iași

Site pentru rezolvarea grilelor de admitere la Medicină, UMF „Grigore T. Popa” Iași. Elevul alege materia sau capitolul, răspunde pe rând, verifică și află pe loc de ce.

Proiect independent, fără legătură oficială cu universitatea. Cele zece grile incluse sunt demonstrative, scrise pentru acest site. Nu sunt subiecte de examen.

## Pornire

Descarci proiectul din butonul **Code**, cu **Download ZIP**, și îl dezarhivezi. Ai nevoie de [Node.js](https://nodejs.org) 22.18 sau mai nou.

Pe Windows, dublu clic pe `Porneste site-ul.bat`. Prima pornire durează mai mult, pentru că descarcă pachetele. Altfel:

```
npm ci
node scripts/start.ts
```

Site-ul se deschide la http://127.0.0.1:3000. Progresul se salvează în browserul fiecărui elev, fără cont.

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
- Un capitol nou apare singur în site. Pentru o materie nouă, adaugi fișierul și îl treci în `src/lib/content.ts`.

Apoi rulezi `npm test`. Dacă o grilă este scrisă greșit, testul spune care este.

Publică doar grile scrise de tine sau pentru care ai acordul autorului. Culegerile din librării au drepturi de autor.

## Structura

| Folder | Ce conține |
| --- | --- |
| `content/` | grilele, separate de aspectul site-ului |
| `src/lib/` | citirea grilelor, filtrele, progresul |
| `src/app/` | paginile: acasă, listă, rezolvare |
| `src/components/` | elementele vizuale; `player/` este modul de rezolvare |
| `tests/` | verificările pentru grile și pentru site |

Culorile, literele și animațiile se schimbă dintr-un singur loc, `src/app/globals.css`. Când grilele vor veni dintr-o bază de date, se schimbă doar `src/lib/content.ts`.

## Comenzi

| Comandă | Ce face |
| --- | --- |
| `npm run dev` | pornește site-ul pentru lucru, cu modificările vizibile imediat |
| `npm test` | verifică grilele și regulile site-ului, sub o secundă |
| `npm run test:site` | construiește site-ul și îl verifică în Microsoft Edge, pe telefon, tabletă și calculator |
| `npm run typecheck`, `npm run lint` | verifică codul |

Alt browser pentru teste: `TEST_BROWSER=chrome npm run test:site`.
