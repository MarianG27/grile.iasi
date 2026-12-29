'use client';

import { useEffect, useMemo, useState } from 'react';
import type { AdminApi, AdminQuestion, DocumentRow, QuestionStatus } from '@/lib/admin/api';
import { questionCount } from '@/lib/model';
import { CATALOG } from '../../../supabase/functions/_shared/catalog.ts';
import { LETTERS, type Letter } from '../../../supabase/functions/_shared/read.ts';
import { Button } from '../button';
import { ChevronLeft, ChevronRight } from '../icons';
import { Field, Notice, Problem, Select, TextArea } from './ui';

const TABS: { status: QuestionStatus; name: string }[] = [{ status: 'de_verificat', name: 'De verificat' }, { status: 'aprobata', name: 'Aprobate' }, { status: 'respinsa', name: 'Respinse' }];

/** Pagina originală, lângă grilă. Un tap o mărește, ca să compari litera mică. */
function Original({ api, document, first, last }: { api: AdminApi; document: string; first: number; last: number }) {
  const [images, setImages] = useState<string[]>([]);
  const [large, setLarge] = useState(false);
  useEffect(() => {
    let open = true;
    void Promise.all(Array.from({ length: last - first + 1 }, (_, i) => api.pageImage(document, first + i))).then((all) => { if (open) setImages(all); }, () => {});
    return () => { open = false; };
  }, [api, document, first, last]);
  return (
    <div className="grid gap-2">
      {images.map((src, i) => (
        <button key={src} type="button" onClick={() => setLarge(!large)} aria-label={`Pagina ${first + i}. ${large ? 'Micșorează' : 'Mărește'}`} className="block max-h-[42vh] w-full overflow-auto lg:max-h-[70vh] rounded-control border-[1.5px] border-line bg-soft text-left">
          {/* Poza vine dintr-un link privat care expiră, deci nu trece prin optimizarea de imagini. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={`Pagina ${first + i} din document`} className={large ? 'w-[200%] max-w-none' : 'w-full'} />
        </button>
      ))}
    </div>
  );
}

function Editor({ api, question: q, onSaved }: { api: AdminApi; question: AdminQuestion; onSaved: (next: AdminQuestion) => void }) {
  const [stem, setStem] = useState(q.stem);
  const [options, setOptions] = useState(() => LETTERS.map((_, i) => q.options[i] ?? ''));
  const [answer, setAnswer] = useState<Letter | null>(q.answer);
  const [why, setWhy] = useState(q.why);
  const [explanation, setExplanation] = useState(q.explanation);
  const [subject, setSubject] = useState(q.subject ?? '');
  const [chapter, setChapter] = useState(q.chapter ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const info = CATALOG.find((s) => s.name === subject);

  const save = async (status: QuestionStatus) => {
    setBusy(true);
    setProblem('');
    const reasons = Object.fromEntries(LETTERS.filter((l) => l !== answer && why[l]?.trim()).map((l) => [l, why[l]!.trim()]));
    try {
      onSaved(await api.saveQuestion(q.id, {
        stem: stem.trim(), options: options.map((o) => o.trim()).filter((o, i) => o || i < q.options.length || status === 'aprobata'), answer, why: reasons, explanation: explanation.trim(),
        subject: subject || null, chapter: chapter || null, status, ...(answer !== q.answer && { answer_source: 'manual' as const }),
      }));
    } catch (e) { setProblem((e as Error).message); setBusy(false); }
  };
  return (
    <div data-subject={info?.slug ?? ''} className="grid gap-4">
      {q.warnings.length > 0 && q.status === 'de_verificat' && <Notice>{q.warnings.map((w) => <p key={w}>{w}</p>)}</Notice>}
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Materia"><Select value={subject} onChange={(e) => { setSubject(e.target.value); setChapter(''); }}><option value="">Alege</option>{CATALOG.map((s) => <option key={s.slug}>{s.name}</option>)}</Select></Field>
        <Field label="Capitolul"><Select value={chapter} onChange={(e) => setChapter(e.target.value)} disabled={!info}><option value="">Alege</option>{info?.chapters.map((c) => <option key={c}>{c}</option>)}</Select></Field>
      </div>
      <Field label="Enunțul"><TextArea value={stem} onChange={(e) => setStem(e.target.value)} className="font-semibold" /></Field>
      <fieldset className="grid gap-2.5">
        <legend className="mb-1.5 text-small font-semibold">Variantele. Atinge litera celei corecte.</legend>
        {LETTERS.map((l, i) => {
          const right = l === answer;
          return (
            <div key={l} className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-x-2.5 gap-y-1.5">
              <label className="press grid size-11 cursor-pointer place-items-center">
                <input type="radio" name={`corect-${q.id}`} checked={right} onChange={() => setAnswer(l)} className="peer sr-only" aria-label={`Varianta ${l} este corectă`} />
                <span className="grid size-9 place-items-center rounded-full border-[1.5px] border-line font-bold text-muted peer-checked:border-strong peer-checked:bg-strong peer-checked:text-paper peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-ink">{l}</span>
              </label>
              <TextArea aria-label={`Varianta ${l}`} value={options[i]} onChange={(e) => setOptions(options.map((o, k) => (k === i ? e.target.value : o)))} className={right ? 'border-strong' : ''} />
              {!right && <TextArea aria-label={`De ce nu ${l}`} placeholder={`De ce nu ${l}`} value={why[l] ?? ''} onChange={(e) => setWhy({ ...why, [l]: e.target.value })} className="col-start-2 min-h-9 bg-soft py-1.5 text-muted sm:text-small" />}
            </div>
          );
        })}
      </fieldset>
      <Field label="Explicația"><TextArea value={explanation} onChange={(e) => setExplanation(e.target.value)} /></Field>
      <p className="text-small text-muted">{q.answer_source === 'document' ? 'Răspunsul este din document.' : q.answer_source === 'ai' ? 'Răspunsul este propus de AI.' : q.answer_source === 'manual' ? 'Răspunsul este ales de tine.' : 'Nu are încă răspuns.'}{q.on_site ? ' Grila este pe site: modificările apar după ce apeși „Publică pe site”.' : ''}</p>
      <Problem>{problem}</Problem>
      <div data-bar className="flex gap-2.5 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:border-t-[1.5px] max-lg:border-line max-lg:bg-paper max-lg:px-4 max-lg:pt-2.5 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {q.status !== 'respinsa' && <button type="button" disabled={busy} onClick={() => save('respinsa')} className="press h-11 rounded-control border-[1.5px] border-line px-5 font-[650] text-wrong hover:border-wrong">Respinge</button>}
        <Button disabled={busy} onClick={() => save('aprobata')} className="max-lg:flex-1">{busy ? 'Se salvează…' : q.status === 'aprobata' ? 'Salvează' : 'Aprobă'}</Button>
      </div>
    </div>
  );
}

export function Review({ api, documentId, onBack }: { api: AdminApi; documentId: string; onBack: () => void }) {
  const [document, setDocument] = useState<DocumentRow | null>(null);
  const [questions, setQuestions] = useState<AdminQuestion[] | null>(null);
  const [status, setStatus] = useState<QuestionStatus>('de_verificat');
  const [at, setAt] = useState(0);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    let open = true;
    void Promise.all([api.documents(), api.questions(documentId)]).then(([all, list]) => { if (!open) return; setDocument(all.find((d) => d.id === documentId) ?? null); setQuestions(list); if (!list.some((q) => q.status === 'de_verificat')) setStatus('aprobata'); }, (e: Error) => { if (open) setProblem(e.message); });
    return () => { open = false; };
  }, [api, documentId]);
  const shown = useMemo(() => (questions ?? []).filter((q) => q.status === status), [questions, status]);
  const index = Math.min(at, Math.max(0, shown.length - 1)), question = shown[index];
  const go = (to: number) => { setAt(to); window.scrollTo({ top: 0 }); };
  const saved = (next: AdminQuestion) => { setQuestions((all) => all!.map((q) => (q.id === next.id ? next : q))); window.scrollTo({ top: 0 }); };

  return (
    <div className="grid gap-4">
      <div><Button kind="text" onClick={onBack}><ChevronLeft className="text-[1.125rem]" />Toate documentele</Button><h2 className="mt-1 text-title font-bold wrap-break-word">{document?.title ?? ' '}</h2></div>
      <Problem>{problem}</Problem>
      {questions && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Ce grile vezi">
          {TABS.map((t) => <button key={t.status} type="button" aria-pressed={t.status === status} onClick={() => { setStatus(t.status); setAt(0); }} className="press h-10 rounded-full border-[1.5px] border-line px-4 text-[0.875rem] font-semibold aria-pressed:border-strong aria-pressed:bg-strong aria-pressed:text-paper">{t.name} {questions.filter((q) => q.status === t.status).length}</button>)}
        </div>
      )}
      {questions === null ? <p className="py-6 text-muted">{problem ? '' : 'Se încarcă…'}</p> : !question ? (
        <p className="rounded-card bg-soft px-5 py-8 text-center font-semibold">{status === 'de_verificat' ? 'Ai verificat tot ce s-a citit până acum.' : 'Nicio grilă aici.'}</p>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <div className="grid gap-2 lg:sticky lg:top-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-small text-muted tabular">Grila {index + 1} din {questionCount(shown.length)}, pagina {question.first_page}{question.last_page > question.first_page ? `–${question.last_page}` : ''}</p>
              <div className="flex gap-2">
                <Button kind="round" aria-label="Grila anterioară" disabled={index === 0} onClick={() => go(index - 1)}><ChevronLeft className="text-[1.125rem]" /></Button>
                <Button kind="round" aria-label="Grila următoare" disabled={index >= shown.length - 1} onClick={() => go(index + 1)}><ChevronRight className="text-[1.125rem]" /></Button>
              </div>
            </div>
            <Original key={`${question.first_page}-${question.last_page}`} api={api} document={documentId} first={question.first_page} last={question.last_page} />
          </div>
          <Editor key={question.id} api={api} question={question} onSaved={saved} />
        </div>
      )}
    </div>
  );
}
