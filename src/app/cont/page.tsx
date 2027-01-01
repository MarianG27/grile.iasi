import type { Metadata } from 'next';
import { StatsPage } from '@/components/stats/stats-page';
import { getSubjects } from '@/lib/content';

export const metadata: Metadata = { title: 'Statistici și cont' };

export default function AccountPage() {
  return <StatsPage subjects={getSubjects()} />;
}
