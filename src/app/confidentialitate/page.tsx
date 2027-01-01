import type { Metadata } from 'next';
import { Contact, Part, TextPage } from '@/components/text-page';

export const metadata: Metadata = { title: 'Confidențialitate' };

/** Scurt și pe înțeles. Dacă site-ul începe să păstreze altceva, se schimbă întâi aici. */
export default function PrivacyPage() {
  return (
    <TextPage title="Ce păstrăm despre tine">
      <Part title="Fără cont"><p>Nimic. Răspunsurile și testele tale stau doar în browserul tău. Dacă îi ștergi datele, dispar.</p></Part>
      <Part title="Cu cont Google">
        <p>De la Google primim numele, adresa de email și poza de profil. Parola ta nu ajunge la noi și nu avem acces la nimic altceva din contul Google.</p>
        <p>În cont se salvează răspunsurile la grile și testele de admitere, cu data lor, ca să le vezi pe orice dispozitiv. Ceilalți elevi nu văd nimic din ele.</p>
        <p>Datele stau în Uniunea Europeană, la Supabase, serviciul care ține baza de date a site-ului. Nu le vindem, nu le dăm altcuiva și nu facem reclame cu ele.</p>
      </Part>
      <Part title="Cum le ștergi"><p>În „Contul meu”, jos, apasă „Șterge contul”. Contul, istoricul și testele se șterg pe loc, de pe toate dispozitivele.</p></Part>
      <Part title="Întrebări"><Contact /></Part>
    </TextPage>
  );
}
