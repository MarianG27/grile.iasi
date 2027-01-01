'use client';

import { useEffect } from 'react';
import { useAttempts } from '@/lib/attempts';
import { useProgress } from '@/lib/progress';
import { useAccount } from '@/lib/session';
import { syncNow, waiting } from '@/lib/sync';

/** Nu arată nimic. Trimite în cont ce s-a răspuns și aduce ce s-a făcut pe alte dispozitive. Fără cont, nu face nimic. */
export function Sync() {
  const account = useAccount()?.id, { log } = useProgress(), attempts = useAttempts();
  // O încercare nereușită se reia la următorul răspuns, la revenirea pe pagină sau când revine internetul. Pagina contului spune ce s-a întâmplat.
  const quietly = (pull?: boolean) => { syncNow(pull).catch(() => {}); };
  useEffect(() => { if (account) quietly(true); }, [account]);
  useEffect(() => {
    if (!account || !waiting()) return;
    const timer = setTimeout(quietly, 1200);
    return () => clearTimeout(timer);
  }, [account, log, attempts]);
  useEffect(() => {
    const seen = () => { if (document.visibilityState === 'visible' || waiting()) quietly(); }, back = () => quietly(true);
    document.addEventListener('visibilitychange', seen);
    window.addEventListener('online', back);
    return () => { document.removeEventListener('visibilitychange', seen); window.removeEventListener('online', back); };
  }, []);
  return null;
}
