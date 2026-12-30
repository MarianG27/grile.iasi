'use client';

import { Suspense, useEffect, useEffectEvent, useRef, useState, type MouseEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import type { NextStep, QuestionSet } from '@/lib/content';
import { askFor, listHref, solveHref } from '@/lib/links';
import { LABELS, type Filter, type Label } from '@/lib/model';
import { forgetAnswers, rememberPlace, saveAnswer, useProgress, useReady, type Resume } from '@/lib/progress';
import { splitStem } from '@/lib/stem';
import { Button, TextLink } from '../button';
import { ChevronLeft, ChevronRight, SubjectIcon } from '../icons';
import { plainText, RichText } from '../rich-text';
import { AnswerPanel, AnswerPlaceholder } from './answer';
import { Options } from './options';
import { Result } from './result';
import { Statements } from './statements';
import { Steps } from './steps';

type Step = number | 'result';
const NUDGE = 'Alege întâi o variantă.';
/** Un clic pe buton nu ia cursorul de tastatură din grilă, altfel Enter ar apăsa din nou același buton. */
const keepFocus = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('button')) e.preventDefault(); };

/** `home` este cartea din cont din care vin grilele, ca #rezolva/…. Ele nu au adresă proprie. */
type Props = { set: QuestionSet; filter: Filter; next: NextStep; home?: string };

/** Paginile sunt pregătite dinainte, iar grila cerută (?grila=…) se află abia în browser. Până atunci pagina are setul de la început. */
export const Player = (props: Props) => <Suspense fallback={<PlayerView {...props} asked={null} />}><AskedPlayer {...props} /></Suspense>;
// Adresa se citește mereu din browser: așa butonul Înapoi deschide grila la care ai rămas.
const AskedPlayer = (props: Props) => <PlayerView {...props} asked={useSearchParams().get('grila')} />;

/** Grilele din cont: aceeași grilă și același progres, fără nimic în adresă. */
export const OwnPlayer = (props: Props & { home: string }) => <PlayerView {...props} asked={null} />;

function PlayerView({ set, filter, next, home, asked }: Props & { asked: string | null }) {
  const { questions, offset, total } = set;
  const ready = useReady();
  const { answers } = useProgress();
  const [picked, setPicked] = useState<Step | null>(() => { const i = questions.findIndex((q) => q.id === asked); return i < 0 ? null : i; });
  const [drafts, setDrafts] = useState<Record<string, Label>>({});
  const [nudge, setNudge] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [keys, setKeys] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const notes = useRef<HTMLElement>(null);
  const after = useRef<'move' | 'verify' | null>(null);

  /** Următoarea grilă fără răspuns de după o poziție, apoi de la început. -1 când nu mai este niciuna. */
  const unanswered = (from: number) => {
    const free = questions.flatMap((q, i) => (i === from || answers[q.id] ? [] : [i]));
    return free.find((i) => i > from) ?? free[0] ?? -1;
  };
  // Fără o grilă cerută în adresă, începem cu prima fără răspuns. Dacă nu mai este niciuna, arătăm rezultatul.
  const start = unanswered(-1);
  const step: Step = picked ?? (start < 0 ? 'result' : start);
  const index = step === 'result' ? questions.length : step;
  const question = step === 'result' ? null : questions[step];
  const answer = question ? answers[question.id] : undefined;
  const chosen = question ? (answer?.chosen ?? drafts[question.id] ?? null) : null;
  const target = unanswered(index);
  const { lead, lists, note } = splitStem(question?.stem ?? '');

  const place = (i: number): Resume => {
    const q = questions[i], where = `Ai rămas la ${filter.chapter && !home ? q.chapter.name : q.subject.name}, grila ${offset + i + 1}`;
    // Dintr-o grilă din cont ținem minte doar capitolul. Enunțul ei nu se scrie în browser.
    return home ? { id: q.id, href: `/admin/${home}/${filter.chapter}`, where, stem: q.chapter.name } : { id: q.id, href: solveHref(filter, offset + i, q.id), where, stem: q.stem };
  };
  const go = (to: Step) => {
    if (typeof to === 'number' && (to < 0 || to >= questions.length)) return;
    after.current = 'move';
    setNudge(false);
    setFresh(null);
    setPicked(to);
    if (!home) window.history.replaceState(null, '', to === 'result' ? window.location.pathname : askFor(questions[to].id));
  };
  const choose = (label: Label) => {
    if (!question || answer) return;
    setNudge(false);
    // Fixăm grila curentă. Altfel, după răspuns, am sări singuri la următoarea nerezolvată.
    setPicked(index);
    setDrafts((d) => ({ ...d, [question.id]: label }));
  };
  const primary = () => {
    if (!question) return;
    if (answer) { go(target < 0 ? 'result' : target); return; }
    if (!chosen) { setNudge(true); return; }
    after.current = 'verify';
    setPicked(index);
    setFresh(question.id);
    saveAnswer(question.id, { chosen, correct: chosen === question.correct });
    rememberPlace(target < 0 ? null : place(target));
  };
  const restart = (ids: string[]) => {
    forgetAnswers(ids);
    setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([id]) => !ids.includes(id))));
    go(questions.findIndex((q) => ids.includes(q.id)));
  };

  // Grila deschisă și încă nerezolvată este locul în care elevul se întoarce data viitoare.
  const remember = useEffectEvent(() => { if (question && !answer) rememberPlace(place(index)); });
  useEffect(() => { if (ready) remember(); }, [ready, index]);

  useEffect(() => {
    const what = after.current;
    after.current = null;
    if (what === 'move') { heading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }
    // Pe telefon, răspunsul poate fi sub marginea ecranului: îl aducem în vedere, fără să ascundem grila.
    if (what === 'verify') notes.current?.firstElementChild?.scrollIntoView({ behavior: keys ? 'auto' : 'smooth', block: 'nearest' });
  }, [step, answer, keys]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const at = e.target as HTMLElement;
    // Tastele merg cât timp cursorul este în grilă sau nicăieri. În meniu și pe linkuri rămân cele obișnuite.
    if (at !== document.body && !root.current?.contains(at)) return;
    const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    const label = LABELS.find((l, i) => key === l || key === String(i + 1));
    if (label && question?.options.some((o) => o.label === label)) choose(label);
    else if (key === 'Enter' && question && !at.closest('button, a')) primary();
    else if (key === 'ArrowRight' && index < questions.length - 1) go(index + 1);
    else if (key === 'ArrowLeft' && index > 0) go(index - 1);
    else return;
    setKeys(true);
    e.preventDefault();
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  const label = !answer ? 'Verifică' : target < 0 ? 'Vezi rezultatul' : target === index + 1 ? 'Următoarea' : 'Continuă';
  const previous = <Button kind="round" aria-label="Grila anterioară" disabled={index === 0} onClick={() => go(index - 1)}><ChevronLeft className="text-[1.125rem]" /></Button>;
  const following = <Button kind="round" aria-label="Grila următoare" disabled={index >= questions.length - 1} onClick={() => go(index + 1)}><ChevronRight className="text-[1.125rem]" /></Button>;

  return (
    <div ref={root} data-subject={question?.subject.slug} onMouseDown={keepFocus} onPointerDown={() => setKeys(false)} data-keys={keys ? '' : undefined} data-await={ready ? undefined : ''}>
      {!question ? <Result questions={questions} answers={answers} next={next} heading={heading} onOpen={go} onRestart={restart} /> : (
        <>
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-3.5 lg:pb-4">
            <p className="flex min-w-0 flex-wrap items-center gap-x-2.5">
              <span><TextLink href={home ?? listHref({ subject: question.subject.slug, chapter: null })} className="rounded-sm font-[650] text-subject-ink underline-offset-4 hover:underline pointer-coarse:py-2.5"><SubjectIcon slug={question.subject.slug} className="mr-1.5 inline-block align-[-0.15em] text-[1.125rem] text-subject" />{question.subject.name}</TextLink><span className="text-[0.875rem] text-muted"> / {question.chapter.name}</span></span>
              {question.demo && <span className="rounded-full bg-soft px-2.5 py-0.5 text-[0.75rem] font-semibold text-muted">Demonstrativă</span>}
            </p>
            <Steps questions={questions} answers={answers} index={index} offset={offset} total={total} onSelect={go} />
          </div>
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_352px]">
            <section aria-label={`Grila ${offset + index + 1}`} className="lg:card lg:px-7 lg:pt-6.5 lg:pb-6">
              <h1 ref={heading} tabIndex={-1} className="text-question font-[650] text-pretty"><RichText>{lead}</RichText></h1>
              {lists.map((items) => <Statements key={items[0].mark} items={items} />)}
              {note && <p className="mt-2 text-body font-medium text-muted"><RichText>{note}</RichText></p>}
              {/* eslint-disable-next-line @next/next/no-img-element -- desenul este deja mic și scris în pagină */}
              {question.figure && <img src={question.figure} alt="Desenul grilei" className="mt-4 max-h-72 max-w-full rounded-control border-[1.5px] border-line bg-paper p-2" />}
              <Options question={question} chosen={chosen} verified={Boolean(answer)} onChoose={choose} />
              <div className="mt-5.5 hidden items-center gap-3.5 lg:flex">
                <Button className="min-w-34" onClick={primary}>{label}</Button>
                {nudge ? <p className="text-small font-semibold">{NUDGE}</p> : <p className="text-small text-muted pointer-coarse:hidden">sau apasă Enter</p>}
                <div className="ml-auto flex gap-2">{previous}{following}</div>
              </div>
            </section>
            <aside ref={notes} aria-label="Răspunsul corect">
              {answer ? <AnswerPanel key={question.id} question={question} chosen={answer.chosen} fresh={fresh === question.id} onRetry={() => restart([question.id])} /> : <AnswerPlaceholder />}
            </aside>
          </div>
          {question.source && <p className="pt-4 text-small text-muted">Sursa: {question.source}.</p>}
          {/* Ce se schimbă pe ecran, spus și cititoarelor de ecran. */}
          <p className="sr-only" role="status">{nudge ? NUDGE : answer ? `${answer.correct ? 'Corect.' : 'Greșit.'} Răspunsul corect este ${question.correct}: ${plainText(question.options.find((o) => o.label === question.correct)!.text)}.` : ''}</p>
          <p className="pt-4 text-small text-muted max-lg:hidden pointer-coarse:hidden">Din tastatură: A–E alege, Enter verifică, săgețile schimbă grila.</p>
          <div data-bar className="fixed inset-x-0 bottom-0 z-10 border-t-[1.5px] border-line bg-paper px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
            {nudge && <p className="pb-2 text-center text-small font-semibold">{NUDGE}</p>}
            <div className="mx-auto flex max-w-2xl gap-2.5">{previous}<Button className="flex-1" onClick={primary}>{label}</Button>{following}</div>
          </div>
        </>
      )}
    </div>
  );
}
