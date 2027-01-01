'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { withOwn } from '@/lib/admin/own';
import { refreshShelf, useShelf } from '@/lib/admin/shelf';
import { useAttempts } from '@/lib/attempts';
import { GOOGLE_ID } from '@/lib/config';
import { ALL, listHref } from '@/lib/links';
import { count, type Subject } from '@/lib/model';
import { useProgress, useReady } from '@/lib/progress';
import { useAccount, type Account } from '@/lib/session';
import { streakOf, type Streak } from '@/lib/stats';
import { useSync } from '@/lib/sync';
import { LinkButton } from '../button';
import { Circle } from '../circle';
import { Chart } from '../icons';
import { AccountFooter } from './account-footer';
import { Activity } from './activity';
import { Avatar } from './avatar';
import { ChapterMap } from './chapter-map';
import { ExamScores } from './exam-scores';
import { GoogleButton } from './google-button';
import { ImportCard } from './import-card';
import { Tiles } from './tiles';

/** Un rând scurt, după cum merg zilele. */
function cheer({ days, today }: Streak, started: boolean) {
  if (!started) return 'Statisticile încep cu prima grilă.';
  if (!days) return 'Azi este o zi bună să reiei grilele.';
  if (!today) return `Rezolvă o grilă azi și ajungi la ${count(days + 1, 'zi', 'zile')} la rând.`;
  return days === 1 ? 'Ai lucrat azi. Revino și mâine.' : `${count(days, 'zi', 'zile')} la rând. Ține-o tot așa!`;
}

/** Sus: cine ești sau, fără cont, intrarea cu Google. */
function Hero({ ready, account, streak, started }: { ready: boolean; account: Account | null; streak: Streak; started: boolean }) {
  if (account) return (
    <section className="on-brand flex flex-wrap items-center gap-x-5 gap-y-4 rounded-card bg-brand px-5 py-6 text-paper sm:px-8 sm:py-7">
      <Avatar name={account.name} photo={account.photo} className="size-16 text-[1.75rem] sm:size-19 sm:text-[2rem]" />
      <div className="min-w-0 flex-1 basis-48"><h1 className="text-title font-bold wrap-break-word">{started ? 'Bună' : 'Bine ai venit'}, {account.name}!</h1><p className="mt-1.5 text-lead font-semibold">{cheer(streak, started)}</p></div>
    </section>
  );
  return (
    <section className={`on-brand grid items-center gap-x-10 gap-y-7 rounded-card bg-brand px-5 py-6.5 text-paper sm:px-9 sm:py-8 ${GOOGLE_ID ? 'md:grid-cols-[minmax(0,1fr)_340px] lg:grid-cols-[minmax(0,1fr)_400px]' : ''}`}>
      <div><h1 className="text-display font-bold">Statisticile tale</h1><p className="mt-3 text-lead font-semibold text-balance">{cheer(streak, started)}</p></div>
      {GOOGLE_ID && (
        <div className="on-paper grid gap-4 rounded-[16px] bg-paper p-5 text-ink sm:p-5.5">
          <div><h2 className="text-heading font-bold">Fă-ți cont cu Google</h2><p className="mt-1.5 text-small text-muted">Progresul, testele și statisticile te urmează pe orice telefon sau calculator. Fără parolă: contul se face singur la prima intrare.</p></div>
          {/* Până citim sesiunea, nu știm dacă este nevoie de el. */}
          {ready ? <GoogleButton /> : <div className="min-h-11" />}
          <p className="text-[0.75rem] text-muted">Folosim doar numele, emailul și poza ta. <Link href="/confidentialitate/" className="rounded-sm font-semibold underline underline-offset-4 pointer-coarse:py-2">Ce păstrăm și cum ștergi</Link></p>
        </div>
      )}
    </section>
  );
}

export function StatsPage({ subjects: open }: { subjects: Subject[] }) {
  const ready = useReady(), account = useAccount(), shelf = useShelf(), sync = useSync(), attempts = useAttempts(), { log, ...state } = useProgress();
  useEffect(() => { refreshShelf().catch(() => { /* fără internet rămâne raftul de data trecută */ }); }, []);
  const subjects = useMemo(() => withOwn(open, shelf), [open, shelf]), exams = useMemo(() => attempts.filter((a) => a.end !== null), [attempts]), streak = useMemo(() => streakOf(log), [log]);
  const ids = subjects.flatMap((s) => s.chapters.flatMap((c) => c.ids)), solved = ids.filter((id) => state.last[id]).length, started = state.tries > 0 || exams.length > 0;
  return (
    <div className="grid gap-4" data-await={ready ? undefined : ''}>
      <Hero ready={ready} account={account} streak={streak} started={started} />
      <ImportCard />
      {started ? (
        <>
          <Tiles state={{ ...state }} log={log} streak={streak} solved={solved} total={ids.length} exams={exams} />
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]"><Activity log={log} /><ExamScores exams={exams} /></div>
          <ChapterMap subjects={subjects} last={state.last} />
        </>
      ) : sync.working ? <p role="status" className="py-14 text-center text-muted">Se aduce progresul din cont…</p> : (
        <section className="card grid justify-items-center gap-4 px-5 py-12 text-center">
          <Circle tone="open" size="size-16 text-[1.875rem]"><Chart /></Circle>
          <p className="max-w-88 text-lead font-semibold text-balance">Aici vezi cât lucrezi, cât de bine și ce capitole mai ai de repetat.</p>
          <div className="flex flex-wrap justify-center gap-2.5"><LinkButton href={listHref(ALL)}>Alege capitolul</LinkButton><LinkButton kind="plain" href="/test/">Fă un test</LinkButton></div>
        </section>
      )}
      {account && <AccountFooter account={account} />}
    </div>
  );
}
