import type { Metadata } from 'next';
import { ExamHome } from '@/components/exam/home';
import { getExamInfo } from '@/lib/content';

export const metadata: Metadata = { title: 'Test de admitere' };

export default function ExamPage() {
  return <ExamHome info={getExamInfo()} />;
}
