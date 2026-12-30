'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { getAdmin } from '@/lib/admin/api';
import { clearShelf, refreshShelf } from '@/lib/admin/shelf';
import { useReady } from '@/lib/progress';
import { Button } from '../button';
import { Documents } from './documents';
import { Login } from './login';
import { Review } from './review';
import { Solve } from './solve';
import { Problem } from './ui';

/** Ecranul deschis stă în adresă, după #, ca butonul Înapoi al telefonului să meargă: #document/…, #rezolva/… sau #rezolva/…/capitol. */
const watchHash = (then: () => void) => { window.addEventListener('hashchange', then); return () => window.removeEventListener('hashchange', then); };
const whereNow = () => window.location.hash;
const parse = (hash: string) => { const [, screen = null, document = '', chapter = null] = /^#(document|rezolva)\/([\w-]+)(?:\/([\w-]+))?$/.exec(hash) ?? []; return { screen, document, chapter }; };

export function AdminApp() {
  const ready = useReady();
  const api = ready ? getAdmin() : null;
  const [inside, setInside] = useState<boolean | null>(null);
  const [problem, setProblem] = useState('');
  const { screen, document, chapter } = parse(useSyncExternalStore(watchHash, whereNow, () => ''));
  useEffect(() => {
    if (!api) return;
    api.restore().then(setInside, (e: Error) => { setInside(false); setProblem(e.message); });
    return api.onSignedOut(() => { clearShelf(); setInside(false); });
  }, [api]);
  // Pregătește pagina principală, unde grilele tale apar imediat ce ajungi.
  useEffect(() => { if (inside) refreshShelf().catch(() => { /* o face ea, când o deschizi */ }); }, [inside]);

  if (ready && !api) return <div className="max-w-xl py-14"><h1 className="text-title font-bold">Administrare</h1><p className="mt-3 text-lead text-muted">Pagina nu este încă legată de baza de date.</p></div>;
  if (!api || inside === null) return <p className="py-14 text-center text-muted">Se încarcă…</p>;
  if (!inside) return <div className="grid gap-4"><Login api={api} onDone={() => { setProblem(''); setInside(true); }} /><div className="mx-auto w-full max-w-sm"><Problem>{problem}</Problem></div></div>;
  if (screen === 'rezolva') return <div className="pt-1.5">{!chapter && <h1 className="sr-only">Grilele tale</h1>}<Solve key={document} api={api} document={document} chapter={chapter} /></div>;
  if (screen === 'document') return <div className="pt-1.5"><h1 className="sr-only">Administrare</h1><Review key={document} api={api} documentId={document} onBack={() => { window.location.hash = ''; }} /></div>;
  return (
    <div className="grid gap-4 pt-1.5">
      <div className="flex items-center justify-between gap-4"><h1 className="text-title font-bold">Administrare</h1><Button kind="text" onClick={() => api.signOut()}>Ieși din cont</Button></div>
      <Documents api={api} onOpen={(id) => { window.location.hash = `document/${id}`; }} />
    </div>
  );
}
