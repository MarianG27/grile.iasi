'use client';

import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { type AdminApi, type DocumentRow, type Rights } from '@/lib/admin/api';
import { CloudError } from '@/lib/cloud';
import { FileProblem, openFiles, type Opened } from '@/lib/admin/pages';
import { count } from '@/lib/model';
import { Button } from '../button';
import { Camera, Upload as UploadIcon } from '../icons';
import { Bar, Field, Input, Problem } from './ui';

const RIGHTS: { value: Rights; name: string; note: string }[] = [
  { value: 'privat', name: 'Doar pentru mine', note: 'Cărți, culegeri și teste ale altora. Grilele lor nu ajung pe site.' },
  { value: 'propriu', name: 'Scris de mine', note: 'Poate fi publicat pe site.' },
  { value: 'acord', name: 'Am acordul scris al autorului', note: 'Poate fi publicat pe site.' },
];
const pageCount = (n: number) => count(n, 'pagină', 'pagini');

/** Alegi fișierele, spui ce sunt, apoi paginile se urcă pe rând. `resume` continuă o încărcare întreruptă. */
export function UploadForm({ api, resume, onDone }: { api: AdminApi; resume?: DocumentRow | null; onDone: () => void }) {
  const [chosen, setChosen] = useState<{ opened: Opened; name: string } | null>(null);
  /** Pozele cu două pagini de carte se taie în două: literele rămân mari, iar AI-ul citește mai bine. */
  const [split, setSplit] = useState(false);
  const [opening, setOpening] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const [problem, setProblem] = useState('');
  const files = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  const pages = useMemo(() => chosen?.opened.pages(split) ?? [], [chosen, split]);
  const choose = async (list: File[]) => {
    if (!list.length) return;
    setProblem('');
    setOpening(true);
    chosen?.opened.close();
    try {
      const opened = await openFiles(list);
      const cut = resume ? opened.pages(true).length === resume.page_count : opened.wide > opened.total / 2;
      if (resume && opened.pages(cut).length !== resume.page_count) { opened.close(); throw new FileProblem(`Alege același fișier ca prima dată. Documentul are ${pageCount(resume.page_count)}, iar cel de acum are alt număr.`); }
      setSplit(cut);
      setChosen({ opened, name: list[0].name.replace(/\.[^.]+$/, '') });
    } catch (e) { setChosen(null); setProblem(e instanceof FileProblem ? e.message : 'Fișierul nu a putut fi deschis.'); }
    setOpening(false);
  };
  const send = async (title: string, rights: Rights) => {
    if (!chosen) return;
    setProblem('');
    setSent(0);
    try {
      const document = resume?.id ?? await api.addDocument(title, rights, pages.length);
      const done = resume ? await api.uploadedPages(document) : new Set<number>();
      for (const [i, prepare] of pages.entries()) { if (!done.has(i + 1)) await api.addPage(document, i + 1, await prepare()); setSent(i + 1); }
      chosen.opened.close();
      setChosen(null);
      onDone();
    } catch (e) { setProblem(`${e instanceof CloudError || e instanceof FileProblem ? e.message : 'Încărcarea s-a oprit.'} Paginile urcate până acum au rămas salvate.`); onDone(); }
    setSent(null);
  };

  /** Lista se copiază întâi: golirea câmpului, ca să poți alege din nou același fișier, o golește și pe ea. */
  const pickFiles = (e: ChangeEvent<HTMLInputElement>) => { const list = [...(e.target.files ?? [])]; e.target.value = ''; void choose(list); };
  const pick = (
    <div className="flex flex-wrap gap-2.5">
      <Button onClick={() => files.current?.click()} disabled={opening} className="max-sm:flex-1"><UploadIcon className="text-[1.125rem]" />{opening ? 'Se deschide…' : chosen ? 'Alege altceva' : 'Alege PDF sau poze'}</Button>
      <Button kind="round" aria-label="Fă o poză" onClick={() => camera.current?.click()} className="pointer-fine:hidden"><Camera className="text-[1.25rem]" /></Button>
      <input ref={files} type="file" accept="application/pdf,image/*" multiple hidden aria-label="Fișiere" onChange={pickFiles} />
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Poză" onChange={pickFiles} />
    </div>
  );
  if (sent !== null && chosen) return (
    <div className="grid gap-2.5" role="status"><p className="font-semibold">Se urcă pagina {Math.min(sent + 1, pages.length)} din {pages.length}</p><Bar value={sent / pages.length} label="Pagini urcate" /><p className="text-small text-muted">Lasă pagina deschisă până se termină. După aceea o poți închide.</p></div>
  );
  if (!chosen) return <div className="grid gap-3">{pick}<Problem>{problem}</Problem></div>;
  return (
    <form action={(form) => send(String(form.get('titlu') ?? ''), (form.get('drepturi') ?? 'privat') as Rights)} className="grid gap-4">
      <p className="text-small text-muted" role="status">{pageCount(pages.length)}, gata de urcat.</p>
      {!resume && <>
        {chosen.opened.wide > 0 && (
          <label className="flex items-start gap-3 rounded-control bg-soft px-3.5 py-2.5">
            <input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} className="mt-1 size-4 accent-brand-ink" />
            <span><span className="block font-semibold">Pozele au câte două pagini de carte</span><span className="block text-small text-muted">Le tai în două, ca AI-ul să vadă literele mai mari.</span></span>
          </label>
        )}
        <Field label="Cum se numește"><Input name="titlu" defaultValue={chosen.name} maxLength={200} required /></Field>
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-small font-semibold">Ce drepturi ai asupra lui?</legend>
          {RIGHTS.map((r, i) => (
            <label key={r.value} className="flex items-start gap-3 rounded-control border-[1.5px] border-line px-3.5 py-2.5 has-checked:border-brand-ink has-checked:bg-soft">
              <input type="radio" name="drepturi" value={r.value} defaultChecked={i === 0} className="mt-1 size-4 accent-brand-ink" />
              <span><span className="block font-semibold">{r.name}</span><span className="block text-small text-muted">{r.note}</span></span>
            </label>
          ))}
        </fieldset>
      </>}
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap gap-2.5"><Button type="submit" className="max-sm:flex-1">{resume ? 'Continuă încărcarea' : 'Încarcă'}</Button><Button kind="text" onClick={() => { chosen.opened.close(); setChosen(null); setProblem(''); }}>Renunță</Button></div>
    </form>
  );
}
