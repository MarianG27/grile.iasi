'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AdminApi, DocumentRow, Pause } from '@/lib/admin/api';
import { count, formatNumber, questionCount } from '@/lib/model';
import { Button, LinkButton } from '../button';
import { Trash } from '../icons';
import { Bar, Notice, Problem } from './ui';
import { UploadForm } from './upload';

const pageCount = (n: number) => count(n, 'pagină', 'pagini');
const time = (d: Date) => d.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
/** Mai este ceva de citit sau de rezolvat, din ce s-a urcat deja. */
const hasWork = (d: DocumentRow) => d.uploaded > d.read + d.failed || d.unsolved > 0 || (!d.joined_at && d.uploaded === d.page_count);

function state(d: DocumentRow): { text: string; value: number | null } {
  if (d.uploaded < d.page_count) return { text: `S-au urcat ${d.uploaded} din ${pageCount(d.page_count)}.`, value: d.uploaded / d.page_count };
  if (d.read + d.failed < d.page_count) return { text: `AI-ul citește: ${d.read + d.failed} din ${pageCount(d.page_count)}.`, value: (d.read + d.failed) / d.page_count };
  if (!d.joined_at) return { text: 'Se pun paginile cap la cap.', value: null };
  const total = d.unsolved + d.to_review + d.approved + d.rejected;
  if (d.unsolved) return { text: `AI-ul caută răspunsurile: ${total - d.unsolved} din ${questionCount(total)}.`, value: 1 - d.unsolved / total };
  if (!total) return { text: 'Nu am găsit grile în acest document.', value: null };
  return { text: [d.to_review && `${questionCount(d.to_review)} de verificat`, d.approved && `${formatNumber(d.approved)} aprobate`, d.published && `${formatNumber(d.published)} pe site`, d.rejected && `${formatNumber(d.rejected)} respinse`].filter(Boolean).join(', '), value: null };
}

export function Documents({ api, onOpen }: { api: AdminApi; onOpen: (id: string) => void }) {
  const [documents, setDocuments] = useState<DocumentRow[] | null>(null);
  const [pause, setPause] = useState<Pause>(null);
  const [computer, setComputer] = useState(false);
  const [problem, setProblem] = useState('');
  const [message, setMessage] = useState('');
  const [resuming, setResuming] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  /** Trezește bucla de lucru, ca un document abia urcat să nu aștepte. */
  const wake = useRef(() => {});
  const refresh = useCallback(async () => {
    try { const [list, stop, works] = await Promise.all([api.documents(), api.pause(), api.computerWorks()]); setDocuments(list); setPause(stop); setComputer(works); return list; } catch (e) { setProblem((e as Error).message); return null; }
  }, [api]);
  useEffect(() => {
    // Cât timp pagina este deschisă, cere ea fiecare pas. Închisă, continuă ceasul de pe server, mai rar.
    let open = true;
    const loop = async () => {
      while (open) {
        const list = await refresh();
        if (!open) return;
        const did = list?.some(hasWork) && document.visibilityState === 'visible' ? await api.work().catch((e: Error) => { setProblem(e.message); return 'pauza'; }) : null;
        if (did === 'pauza') await refresh();
        if (did === null || did === 'pauza') await new Promise<void>((next) => { const timer = setTimeout(next, 8000); wake.current = () => { clearTimeout(timer); next(); }; });
      }
    };
    void loop();
    return () => { open = false; };
  }, [api, refresh]);

  const attempt = async (work: () => Promise<unknown>) => { setProblem(''); try { await work(); } catch (e) { setProblem((e as Error).message); } await refresh(); wake.current(); };
  const remove = (d: DocumentRow) => { if (window.confirm(`Ștergi „${d.title}”, cu toate paginile și grilele lui? Nu se poate anula.`)) void attempt(() => api.deleteDocument(d.id, d.page_count)); };
  const publish = async () => {
    setPublishing(true);
    setMessage('');
    await attempt(async () => { const { count: n } = await api.publish(); setMessage(`Gata. Site-ul va avea ${questionCount(n)} din administrare, în câteva minute.`); });
    setPublishing(false);
  };
  const ready = (documents ?? []).reduce((sum, d) => sum + d.to_publish, 0);

  return (
    <div className="grid gap-4">
      <section className="card grid gap-3 p-5 sm:p-6" aria-labelledby="incarca">
        <div><h2 id="incarca" className="text-heading font-bold">Încarcă un test sau o carte</h2><p className="mt-1 text-small text-muted">AI-ul scoate grilele, le pune pe capitole și caută răspunsul corect. Tu le verifici.</p></div>
        <UploadForm api={api} onDone={() => wake.current()} />
      </section>
      <Problem>{problem}</Problem>
      {message && <p role="status" className="rounded-control bg-soft px-3.5 py-2.5 text-small font-semibold text-brand-ink">{message}</p>}
      {documents?.some(hasWork) && (computer
        ? <Notice><p className="font-semibold">Lucrează calculatorul tău</p><p>Citește fără limită cât este pornit. Poți închide pagina.</p></Notice>
        : pause && <Notice><p className="font-semibold">Pauză până la {time(pause.until)}</p><p>{pause.note} Dacă pornești cititorul pe calculator, merge și acum.</p></Notice>)}
      {ready > 0 && (
        <section className="on-brand flex flex-wrap items-center justify-between gap-4 rounded-card bg-brand px-5 py-4.5 text-paper sm:px-6">
          <p className="text-lead font-semibold">{ready === 1 ? 'O modificare așteaptă' : `${count(ready, 'modificare', 'modificări')} așteaptă`} să ajungă pe site.</p>
          <Button kind="sun" onClick={publish} disabled={publishing}>{publishing ? 'Se publică…' : 'Publică pe site'}</Button>
        </section>
      )}
      {documents === null ? <p className="py-6 text-muted">{problem ? '' : 'Se încarcă…'}</p> : documents.length === 0 ? <p className="py-6 text-center text-muted">Nu ai încărcat încă nimic.</p> : (
        <ul className="grid gap-3" aria-label="Documente">
          {documents.map((d) => {
            const { text, value } = state(d);
            return (
              <li key={d.id} className="card grid gap-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><h3 className="text-lead font-bold wrap-break-word">{d.title}</h3><p className="mt-0.5 text-small text-muted">{pageCount(d.page_count)} · {d.rights === 'privat' ? 'doar pentru tine' : 'se poate publica'}</p></div>
                  <button type="button" onClick={() => remove(d)} aria-label={`Șterge „${d.title}”`} className="press -mt-1 -mr-1.5 grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-soft hover:text-wrong"><Trash className="text-[1.125rem]" /></button>
                </div>
                <p className="text-body">{text}</p>
                {value !== null && <Bar value={value} label={text} />}
                {d.failed > 0 && <Notice><p className="font-semibold">{d.failed === 1 ? 'O pagină nu a putut fi citită' : `${pageCount(d.failed)} nu au putut fi citite`}.</p><p><button type="button" className="font-semibold underline underline-offset-3" onClick={() => attempt(() => api.retryPages(d.id))}>Încearcă din nou</button></p></Notice>}
                {d.uploaded < d.page_count && (resuming === d.id ? <UploadForm api={api} resume={d} onDone={() => { setResuming(null); wake.current(); }} /> : <div><Button kind="text" onClick={() => setResuming(d.id)}>Continuă încărcarea</Button></div>)}
                {d.to_review + d.approved + d.rejected > 0 && (
                  // O carte doar pentru tine este mai ales de rezolvat, iar una pentru site, de verificat.
                  <div className={`flex flex-wrap items-center gap-x-5 gap-y-2 ${d.rights === 'privat' ? '' : 'flex-row-reverse justify-end'}`}>
                    {d.to_review + d.approved > 0 && <LinkButton kind={d.rights === 'privat' ? 'primary' : 'text'} href={`#rezolva/${d.id}`} className={d.rights === 'privat' ? 'max-sm:w-full' : ''}>Rezolvă</LinkButton>}
                    <Button kind={d.rights === 'privat' ? 'text' : 'primary'} onClick={() => onOpen(d.id)} className={d.rights === 'privat' ? '' : 'max-sm:w-full'}>{d.to_review ? 'Verifică grilele' : 'Vezi grilele'}</Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
