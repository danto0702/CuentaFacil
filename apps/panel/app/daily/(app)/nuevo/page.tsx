import { isDay, listOpen } from '@/lib/daily';
import { heySession } from '@/lib/hey';
import { todayBogota } from '@/lib/portal';
import { one, type Search } from '../../../wallet/parts';
import { Flash } from '../../parts';
import { ItemForm } from '../../ui';

export const metadata = { title: 'Anotar' };

export default async function NewPage({ searchParams }: { searchParams: Search }) {
  const w = await heySession('/daily');
  if (w.status === 'none') return null;
  const day = one((await searchParams).d) ?? '';
  const items = await listOpen(w, todayBogota());
  return (
    <div className="wl-column">
      <h1>Anotar</h1>
      <Flash search={searchParams} />
      {w.canWrite && (
        <ItemForm
          v={{
            kind: 'task',
            title: '',
            date: isDay(day) ? day : '',
            time: '',
            place: '',
            list: '',
            repeat: '',
            every: 1,
            weekdays: [],
            remind: null,
          }}
          lists={[...new Set(items.flatMap((i) => i.list ?? []))]}
        />
      )}
    </div>
  );
}
