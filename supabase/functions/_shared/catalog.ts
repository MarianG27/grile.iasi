// Materiile și capitolele pentru admiterea la UMF Iași, după „Tematica de concurs”, Anexa 3 la metodologia din 2026.
// AI-ul alege doar dintre ele, iar site-ul le arată în această ordine. Biologia urmează capitolele cărții din bibliografie.
export type SubjectInfo = { slug: string; name: string; /** Începutul codului grilelor: bio-001. */ code: string; chapters: string[] };

export const CATALOG: SubjectInfo[] = [
  { slug: 'biologie', name: 'Biologie', code: 'bio', chapters: [
    'Introducere în anatomie și fiziologie', 'Bazele chimice ale anatomiei și fiziologiei', 'Celulele și fiziologia celulară', 'Țesuturile', 'Sistemul tegumentar',
    'Oasele și articulațiile', 'Sistemul osos', 'Țesutul muscular', 'Sistemul muscular', 'Țesutul nervos', 'Organizarea sistemului nervos', 'Organele de simț',
    'Sistemul endocrin', 'Sângele', 'Sistemul cardiovascular', 'Sistemul limfatic și imun', 'Sistemul respirator', 'Sistemul digestiv', 'Metabolism și nutriție',
    'Sistemul urinar', 'Echilibrul hidro-electrolitic și acido-bazic', 'Sistemul reproducător masculin', 'Sistemul reproducător feminin',
  ] },
  { slug: 'chimie-organica', name: 'Chimie organică', code: 'chi', chapters: [
    'Structura compușilor organici', 'Alcani', 'Alchene și alchine', 'Hidrocarburi aromatice', 'Derivați halogenați', 'Alcooli și fenoli', 'Compuși carbonilici',
    'Acizi carboxilici și derivați funcționali', 'Amine', 'Aminoacizi', 'Zaharide', 'Izomerie', 'Concentrații și calcule stoechiometrice',
  ] },
  { slug: 'fizica', name: 'Fizică', code: 'fiz', chapters: ['Optică geometrică', 'Termodinamică', 'Curent continuu'] },
];

/** Partea din adresă a unui capitol: „Țesutul nervos” devine „tesutul-nervos”. */
export const slugOf = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
