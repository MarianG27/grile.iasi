import { ContinueCard } from '@/components/continue-card';
import { ExamCard } from '@/components/exam/card';
import { SubjectList } from '@/components/subject-list';
import { getExamInfo, getSet, getSubjects } from '@/lib/content';
import { ALL } from '@/lib/links';

export default function HomePage() {
  const subjects = getSubjects();
  const first = getSet(ALL).questions[0];
  return (
    <div className="grid gap-4">
      <section className="on-brand grid items-center gap-x-10 gap-y-9 rounded-card bg-brand px-5 pt-6.5 pb-5 text-paper sm:p-9 md:grid-cols-[minmax(0,1fr)_332px] lg:grid-cols-[minmax(0,1fr)_400px] lg:px-10 lg:py-9.5">
        <div>
          <h1 className="text-display font-bold">Grile pentru admiterea la Medicină, UMF Iași.</h1>
          <p className="mt-3.5 text-lead font-semibold text-balance">Răspunzi, verifici și vezi pe loc răspunsul corect.</p>
        </div>
        <ContinueCard subjects={subjects} first={{ id: first.id, stem: first.stem }} />
      </section>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <SubjectList subjects={subjects} />
        <ExamCard info={getExamInfo()} />
      </div>
    </div>
  );
}
