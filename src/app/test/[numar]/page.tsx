import type { Metadata } from 'next';
import { Exam } from '@/components/exam/exam';
import { getExamInfo, getExams } from '@/lib/content';

type Props = { params: Promise<{ numar: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => getExams().map((_, i) => ({ numar: String(i + 1) }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Testul ${(await params).numar}` };
}

export default async function ExamRunPage({ params }: Props) {
  const number = Number((await params).numar);
  return <Exam key={number} info={getExamInfo()} number={number} questions={getExams()[number - 1]} />;
}
