/** Sorting one day's routine entries by time and result. `today` and `now` ('HH:MM') are in the user's timezone. */
export const isPast = (t, today, now) => t.scheduledDate < today || (t.scheduledDate === today && !!t.startTime && t.startTime < now);

/** Today: what is next, what is still pending from earlier, what comes later, and what is finished. */
export function groupDay(items, today, now) {
  const open = items.filter((t) => t.status === 'pending');
  const ahead = open.filter((t) => !isPast(t, today, now));
  const next = ahead.find((t) => t.scheduledDate === today && t.startTime) ?? null;
  return {
    next, late: open.filter((t) => isPast(t, today, now)), later: ahead.filter((t) => t !== next),
    completed: items.filter((t) => t.status === 'completed'), skipped: items.filter((t) => t.status === 'skipped'),
  };
}

export const PARTS = [['Morning', 'M', (t) => t < '12:00'], ['Afternoon', 'A', (t) => t < '17:00'], ['Evening', 'E', () => true]];
const partOf = (t) => PARTS.findIndex(([, , fits]) => fits(t.startTime ?? '00:00')); // entries without a time sit with the morning

/** done | some | missed | open | skipped. Today is never "missed", because there is still time to do it. */
export function resultOf(items, today, now) {
  const counted = items.filter((t) => t.status !== 'skipped');
  if (!counted.length) return 'skipped';
  const done = counted.filter((t) => t.status === 'completed').length;
  if (done === counted.length) return 'done';
  if (!counted.some((t) => t.status === 'pending' && isPast(t, today, now))) return 'open';
  return done || counted[0].scheduledDate === today ? 'some' : 'missed';
}
/** The parts of the day that have something scheduled, each with its result. */
export const partsOf = (items, today, now) => PARTS.map(([name, letter], i) => ({ name, letter, items: items.filter((t) => partOf(t) === i) }))
  .filter((p) => p.items.length).map((p) => ({ ...p, result: resultOf(p.items, today, now) }));

export function timeUntil(time, now) {
  const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const left = minutes(time) - minutes(now);
  if (left <= 0) return 'now';
  return `in ${[left >= 60 && `${Math.floor(left / 60)} h`, left % 60 > 0 && `${left % 60} min`].filter(Boolean).join(' ')}`;
}
