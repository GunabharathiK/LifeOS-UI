import { cn } from '../../../shared/lib/cn.js';
import { formatTime } from '../../../shared/lib/dates.js';
import { moduleTone } from '../../../shared/lib/module-registry.js';

const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
/** The day as one line: what's behind you, where you are, and what's ahead. */
export function DayRibbon({ items, time }) {
  const timed = items.filter((t) => t.startTime);
  const now = minutes(time);
  const start = Math.min(6 * 60, now, ...timed.map((t) => minutes(t.startTime)));
  const from = Math.floor(start / 60) * 60;
  const at = (m) => `${((m - from) / (1440 - from)) * 100}%`;
  const hours = [6, 9, 12, 15, 18, 21].filter((h) => h * 60 >= from);
  return (
    <figure aria-label={`${timed.length} timed activities today, now ${formatTime(time)}`} className="pt-7">
      <div className="relative h-9 rounded-lg bg-white/10">
        <div className="absolute inset-y-0 left-0 rounded-l-lg bg-white/10" style={{ width: at(now) }} />
        {timed.map((t) => {
          const s = minutes(t.startTime);
          const e = t.endTime ? minutes(t.endTime) : s + 20;
          return <span key={t.id} title={`${formatTime(t.startTime)} ${t.title}`} className={cn('absolute inset-y-2 min-w-1.5 rounded border border-sage-600 bg-sage-100', t.module !== 'planner' && moduleTone(t.module), t.status !== 'pending' && 'opacity-40')} style={{ left: at(s), width: `${((e - s) / (1440 - from)) * 100}%` }} />;
        })}
        <span className="absolute -top-1.5 -bottom-1.5 w-0.5 bg-sun" style={{ left: at(now) }}>
          <span className={cn('absolute -top-5 text-xs font-semibold whitespace-nowrap text-sun', now > 1260 ? 'right-0' : now - from < 90 ? 'left-0' : '-translate-x-1/2')}>{formatTime(time)}</span>
        </span>
      </div>
      <div className="relative mt-1.5 h-4 text-xs text-sage-100/80" aria-hidden>{hours.map((h) => <span key={h} className="absolute -translate-x-1/2 first:translate-x-0" style={{ left: at(h * 60) }}>{h % 12 || 12}{h < 12 ? 'am' : 'pm'}</span>)}</div>
    </figure>
  );
}
