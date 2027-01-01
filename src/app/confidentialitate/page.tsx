import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { LinkButton } from '@/components/button';

export const metadata: Metadata = { title: 'Ce păstrăm despre tine' };

const Part = ({ title, children }: { title: string; children: ReactNode }) => <section><h2 className="text-heading font-bold">{title}</h2><div className="mt-2 grid gap-2">{children}</div></section>;

/** Scurt și pe înțeles. Dacă site-ul începe să păstreze altceva, se schimbă întâi aici. */
export default function PrivacyPage() {
  return (
    <article className="grid max-w-2xl gap-7 py-4">
      <h1 className="text-title font-bold">Ce păstrăm despre tine</h1>
      <Part title="Fără cont"><p>Nimic. Răspunsurile și testele tale stau doar în browserul tău. Dacă îi ștergi datele, dispar.</p></Part>
      <Part title="Cu cont Google">
        <p>De la Google primim numele, adresa de email și poza de profil. Parola ta nu ajunge la noi și nu avem acces la nimic altceva din contul Google.</p>
        <p>În cont se salvează răspunsurile la grile și testele de admitere, cu data lor, ca să le vezi pe orice dispozitiv. Ceilalți elevi nu văd nimic din ele.</p>
        <p>Datele stau în Uniunea Europeană, la Supabase, serviciul care ține baza de date a site-ului. Nu le vindem, nu le dăm altcuiva și nu facem reclame cu ele.</p>
      </Part>
      <Part title="Cum le ștergi"><p>În „Contul meu”, jos, apasă „Șterge contul”. Contul, istoricul și testele se șterg pe loc, de pe toate dispozitivele.</p></Part>
      <Part title="Întrebări"><p>Site-ul este un proiect independent. Ne poți scrie pe <a href="https://github.com/MarianG27/grile.iasi/issues" className="inline-block rounded-sm font-semibold text-brand-ink underline underline-offset-4 pointer-coarse:py-1.5">pagina proiectului de pe GitHub</a>. Ce scrii acolo se vede public, deci nu pune date personale.</p></Part>
      <div><LinkButton kind="plain" href="/cont/">Înapoi la cont</LinkButton></div>
    </article>
  );
}
