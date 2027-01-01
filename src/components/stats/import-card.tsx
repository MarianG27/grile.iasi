'use client';

import { useState } from 'react';
import { visitorExams } from '@/lib/attempts';
import { isAnswer } from '@/lib/log';
import { count } from '@/lib/model';
import { useReady, visitorLog } from '@/lib/progress';
import { useAccount } from '@/lib/session';
import { bringVisitor, forgetDevice, syncNow } from '@/lib/sync';
import { Button } from '../button';

/** Ce s-a rezolvat pe acest dispozitiv înainte de intrarea în cont se poate aduce în el. */
export function ImportCard() {
  const ready = useReady(), account = useAccount();
  return ready && account ? <Offer key={account.id} /> : null;
}
/** Întreabă, nu aduce singur: pe un telefon împrumutat, răspunsurile pot fi ale altcuiva. */
function Offer() {
  const [found, setFound] = useState(() => { const answers = visitorLog().filter(isAnswer).length, exams = visitorExams().length; return [answers && count(answers, 'grilă rezolvată', 'grile rezolvate'), exams && count(exams, 'test dat', 'teste date')].filter(Boolean).join(' și '); });
  const [sure, setSure] = useState(false);
  if (!found) return null;
  const bring = () => { bringVisitor(); setFound(''); syncNow().catch(() => { /* rămâne la rând și pleacă mai târziu */ }); };
  return (
    <section aria-label="Progresul de pe acest dispozitiv" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-card border-[1.5px] border-choice-line bg-choice/45 px-5 py-4">
      <div className="min-w-0 flex-1 basis-64"><p className="font-bold">{sure ? 'Le ștergi de pe acest dispozitiv?' : `Ai ${found} aici, fără cont.`}</p><p className="mt-0.5 text-small">{sure ? 'Nu se mai pot aduce înapoi.' : 'Le aduci în contul tău, ca să le vezi pe orice dispozitiv?'}</p></div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {sure ? <><Button kind="plain" onClick={() => { forgetDevice(null); setFound(''); }}>Șterge-le</Button><Button kind="text" onClick={() => setSure(false)}>Înapoi</Button></> : <><Button onClick={bring}>Adu-le în cont</Button><Button kind="text" onClick={() => setSure(true)}>Nu sunt ale mele</Button></>}
      </div>
    </section>
  );
}
