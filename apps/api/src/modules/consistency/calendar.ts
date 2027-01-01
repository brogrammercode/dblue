import { z } from 'zod';

export const DAY = z.iso.date();

export function trackerToday(timeZone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)?.value).join('-');
}

export function moveDay(date: string, days: number) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function yearWindow(today: string) {
  const todayDate = new Date(today + 'T00:00:00Z');
  const year = todayDate.getUTCFullYear() - 1;
  const month = todayDate.getUTCMonth();
  const maxDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const anniversary = new Date(Date.UTC(year, month, Math.min(todayDate.getUTCDate(), maxDay)));
  return moveDay(anniversary.toISOString().slice(0, 10), 1);
}

export function summarize(days: string[], today: string) {
  const completed = new Set(days);
  let longest = 0;
  let run = 0;
  let previous: string | undefined;
  for (const day of [...completed].sort()) {
    run = previous && moveDay(previous, 1) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }
  let at = completed.has(today) ? today : moveDay(today, -1);
  let current = 0;
  while (completed.has(at)) {
    current++;
    at = moveDay(at, -1);
  }
  return { completed: completed.size, longest, current };
}
