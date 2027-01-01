import type { Metadata } from 'next';
import { Contact, Part, TextPage } from '@/components/text-page';

export const metadata: Metadata = { title: 'Termeni' };

export default function TermsPage() {
  return (
    <TextPage title="Termenii site-ului">
      <Part title="Ce este site-ul"><p>Grile Iași este un proiect independent și gratuit, pentru exersat grile înainte de admiterea la Medicină. Nu are legătură cu UMF Iași, iar grilele nu sunt subiecte oficiale.</p></Part>
      <Part title="Despre grile"><p>Le scriem cu grijă, dar pot avea greșeli. Pentru examen, baza rămâne manualul din programă. Scorul de la test arată cum stai la grilele de aici, nu ce notă vei lua.</p></Part>
      <Part title="Contul tău"><p>Nu ai nevoie de cont ca să rezolvi grile. Dacă îți faci unul, folosește-l doar tu și nu încerca să ajungi la datele altora sau să încarci site-ul cu cereri automate. Un cont folosit așa poate fi închis. Pe al tău îl poți șterge oricând, din „Contul meu”.</p></Part>
      <Part title="Ce se poate schimba"><p>Grilele și paginile se schimbă pe măsură ce lucrăm la ele. Site-ul poate să nu meargă uneori sau să se oprească, pentru că este făcut în timpul liber.</p></Part>
      <Part title="Ai găsit o greșeală?"><Contact /></Part>
    </TextPage>
  );
}
