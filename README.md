# grile.iasi

Site local de grile pentru admiterea la Medicină la Iași, cu asistent AI bazat pe Llama. Interfața este în limba română.

- Grile pe capitole, cu progres salvat în browser
- Simulare de examen cu cronometru și notă estimată
- Reluarea greșelilor, căutare fără diacritice, corectarea grilelor
- Import de grile din text
- Asistent AI care rulează pe calculatorul tău, prin [Ollama](https://ollama.com)

Proiect independent, fără legătură oficială cu UMF „Grigore T. Popa” Iași.

## Pornire

Ai nevoie de [Node.js](https://nodejs.org) 20 sau mai nou. Nu există pachete de instalat.

```
node server.js
```

Deschide apoi http://localhost:3000. Pe Windows poți da dublu clic pe `Porneste site-ul.bat`.

Pentru AI, instalează Ollama și descarcă modelul (circa 4,9 GB):

```
ollama pull llama3.1:8b
```

Site-ul merge și fără AI. Alt model se alege cu variabila `AI_MODEL`.

## Grilele

Repository-ul conține 66 de grile originale de chimie organică. Nu sunt subiecte de examen și nu au fost verificate de un profesor.

Culegerile publicate nu sunt incluse, pentru că au drepturi de autor. Îți poți adăuga propriile grile din pagina „Importă”:

```
1. Care os este lung?
A. femurul
B. sternul
C. rotula
D. omoplatul
E. calcaneul
Răspuns: A
```

Grilele importate se salvează în `date/` și sunt ignorate de Git. Simularea completă cere cel puțin 72 de grile dintr-un set cu `"materie": "Biologie"`, în același format JSON ca `date/chimie-organica.json`.

## Atenție

Asistentul AI poate greși. Verifică informațiile în manual.
