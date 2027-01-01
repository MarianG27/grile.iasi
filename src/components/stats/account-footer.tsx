'use client';

import { useState } from 'react';
import { count } from '@/lib/model';
import type { Account } from '@/lib/session';
import { forgetDevice, leave, syncNow, useSync, waiting } from '@/lib/sync';
import { Problem } from '../admin/ui';
import { Button } from '../button';

/** Contul deschis: dacă totul a ajuns în el, ieșirea și ștergerea lui. Ce nu se poate da înapoi se întreabă încă o dată. */
export function AccountFooter({ account }: { account: Account }) {
  const sync = useSync(), left = waiting();
  const [ask, setAsk] = useState<'ies' | 'șterg' | null>(null), [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  const run = async (work: () => Promise<unknown>) => { setBusy(true); setProblem(''); try { await work(); } catch (e) { setProblem((e as Error).message); setAsk((a) => a ?? 'ies'); } setBusy(false); };
  const remove = () => run(async () => { await (await import('@/lib/cloud')).getStudent()!.deleteAccount(); forgetDevice(account.id); });
  return (
    <section aria-label="Contul tău" className="grid gap-3 px-1 text-small text-muted">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p role="status" className="min-w-0 wrap-break-word">{sync.working ? 'Se salvează în cont…' : left ? `${count(left, 'răspuns așteaptă', 'răspunsuri așteaptă')} să ajungă în cont. ${sync.problem}` : sync.problem || `Totul este salvat în contul ${account.email}.`}{!sync.working && sync.problem && <> <Button kind="text" onClick={() => { syncNow(true).catch(() => {}); }}>Încearcă din nou</Button></>}</p>
        {!ask && <div className="flex gap-x-6"><Button kind="text" disabled={busy} onClick={() => run(() => leave())}>Ieși din cont</Button><Button kind="text" className="text-wrong" onClick={() => { setProblem(''); setAsk('șterg'); }}>Șterge contul</Button></div>}
      </div>
      {ask && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-card border-[1.5px] border-wrong-line bg-wrong-soft px-5 py-4 text-ink">
          <p className="min-w-0 flex-1 basis-64 font-semibold">{ask === 'șterg' ? 'Ștergi contul, cu tot istoricul și testele, de pe toate dispozitivele? Nu se poate anula.' : problem}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><Button kind="plain" disabled={busy} className="text-wrong" onClick={() => (ask === 'șterg' ? remove() : run(() => leave(true)))}>{ask === 'șterg' ? 'Șterge contul' : 'Ieși oricum și pierde-le'}</Button><Button kind="text" onClick={() => { setAsk(null); setProblem(''); }}>Înapoi</Button></div>
        </div>
      )}
      {ask === 'șterg' && <Problem>{problem}</Problem>}
    </section>
  );
}
