'use client';

import { useEffect, useEffectEvent, useRef, useState, type MouseEvent, type ReactNode, type Ref } from 'react';
import { LABELS, type Label, type Question } from '@/lib/model';
import { splitStem } from '@/lib/stem';
import { Button } from '../button';
import { ChevronLeft, ChevronRight } from '../icons';
import { RichText } from '../rich-text';
import { Options } from './options';
import { Statements } from './statements';

/** Un clic pe buton nu ia cursorul de tastatură din grilă, altfel Enter ar apăsa din nou același buton. */
const keepFocus = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('button')) e.preventDefault(); };

/** Când elevul trece la altceva, pagina urcă la început, iar un cititor de ecran ajunge pe titlul nou. `move` se cheamă chiar înainte, iar `arrived` spune că ecranul întreg apare ca urmare a unei apăsări. */
export function useArrival(step: unknown, arrived = false) {
  const heading = useRef<HTMLHeadingElement>(null), moved = useRef(arrived);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);
  return { heading, move: () => { moved.current = true; } };
}

type Props = {
  question: Question;
  /** Poziția grilei între cele de pe ecran și numărul cu care se vede. */
  index: number; last: number; number: number;
  chosen: Label | null; verified: boolean; onChoose: (label: Label) => void;
  /** Butonul principal. `nudge` spune ce lipsește ca să meargă. */
  action: string; onAction: () => void; nudge?: string | null;
  onGo: (index: number) => void;
  /** Grila tocmai a fost verificată: pe telefon, răspunsul vine în vedere. */
  fresh?: boolean;
  heading: Ref<HTMLHeadingElement>;
  top: ReactNode; aside: ReactNode; asideLabel: string;
  /** Ce se schimbă pe ecran, spus și cititoarelor de ecran. */
  status: string;
  /** Ce face Enter, pentru rândul despre tastatură. */
  enter: string;
  /** În timpul unui test, cartea și pagina ar fi un indiciu. */
  source?: boolean;
};

/** Ecranul unei grile, același la exersat, în timpul unui test și după el. */
export function QuestionScreen({ question, index, last, number, chosen, verified, onChoose, action, onAction, nudge, onGo, fresh = false, heading, top, aside, asideLabel, status, enter, source = true }: Props) {
  const [keys, setKeys] = useState(false);
  const root = useRef<HTMLDivElement>(null), notes = useRef<HTMLElement>(null);
  const { lead, lists, note } = splitStem(question.stem);

  // Pe telefon, răspunsul poate fi sub marginea ecranului: îl aducem în vedere, fără să ascundem grila.
  const reveal = useEffectEvent(() => { notes.current?.firstElementChild?.scrollIntoView({ behavior: keys ? 'auto' : 'smooth', block: 'nearest' }); });
  useEffect(() => { if (fresh) reveal(); }, [fresh, question.id]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || document.querySelector('dialog[open]')) return;
    const at = e.target as HTMLElement;
    // Tastele merg cât timp cursorul este în grilă sau nicăieri. În meniu și pe linkuri rămân cele obișnuite.
    if (at !== document.body && !root.current?.contains(at)) return;
    const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    const label = LABELS.find((l, i) => key === l || key === String(i + 1));
    if (label && question.options.some((o) => o.label === label)) onChoose(label);
    else if (key === 'Enter' && !at.closest('button, a')) onAction();
    else if (key === 'ArrowRight' && index < last) onGo(index + 1);
    else if (key === 'ArrowLeft' && index > 0) onGo(index - 1);
    else return;
    setKeys(true);
    e.preventDefault();
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  const previous = <Button kind="round" aria-label="Grila anterioară" disabled={index === 0} onClick={() => onGo(index - 1)}><ChevronLeft className="text-[1.125rem]" /></Button>;
  const following = <Button kind="round" aria-label="Grila următoare" disabled={index >= last} onClick={() => onGo(index + 1)}><ChevronRight className="text-[1.125rem]" /></Button>;
  return (
    <div ref={root} data-subject={question.subject.slug} onMouseDown={keepFocus} onPointerDown={() => setKeys(false)} data-keys={keys ? '' : undefined}>
      {top}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_352px]">
        <section aria-label={`Grila ${number}`} className="lg:card lg:px-7 lg:pt-6.5 lg:pb-6">
          <h1 ref={heading} tabIndex={-1} className="text-question font-[650] text-pretty"><RichText>{lead}</RichText></h1>
          {lists.map((items) => <Statements key={items[0].mark} items={items} />)}
          {note && <p className="mt-2 text-body font-medium text-muted"><RichText>{note}</RichText></p>}
          {/* eslint-disable-next-line @next/next/no-img-element -- desenul este deja mic și scris în pagină */}
          {question.figure && <img src={question.figure} alt="Desenul grilei" className="mt-4 max-h-72 max-w-full rounded-control border-[1.5px] border-line bg-paper p-2" />}
          <Options question={question} chosen={chosen} verified={verified} onChoose={onChoose} />
          <div className="mt-5.5 hidden items-center gap-3.5 lg:flex">
            <Button className="min-w-34" onClick={onAction}>{action}</Button>
            {nudge ? <p className="text-small font-semibold">{nudge}</p> : <p className="text-small text-muted pointer-coarse:hidden">sau apasă Enter</p>}
            <div className="ml-auto flex gap-2">{previous}{following}</div>
          </div>
        </section>
        <aside ref={notes} aria-label={asideLabel}>{aside}</aside>
      </div>
      {source && question.source && <p className="pt-4 text-small text-muted">Sursa: {question.source}.</p>}
      <p className="sr-only" role="status">{status}</p>
      <p className="pt-4 text-small text-muted max-lg:hidden pointer-coarse:hidden">Din tastatură: A–E alege, Enter {enter}, săgețile schimbă grila.</p>
      <div data-bar className="fixed inset-x-0 bottom-0 z-10 border-t-[1.5px] border-line bg-paper px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        {nudge && <p className="pb-2 text-center text-small font-semibold">{nudge}</p>}
        <div className="mx-auto flex max-w-2xl gap-2.5">{previous}<Button className="flex-1 max-[22.5rem]:px-2" onClick={onAction}>{action}</Button>{following}</div>
      </div>
    </div>
  );
}
