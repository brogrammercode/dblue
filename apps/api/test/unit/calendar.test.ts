import { describe, expect, it } from 'vitest';
import { DAY, summarize, trackerToday, yearWindow } from '../../src/modules/consistency/calendar';

describe('tracker calendar', () => {
  it('uses the tracker time zone around midnight', () => {
    const instant = new Date('2027-01-02T00:10:00Z');
    expect(trackerToday('America/Los_Angeles', instant)).toBe('2027-01-01');
    expect(trackerToday('Asia/Kolkata', instant)).toBe('2027-01-02');
  });
  it('keeps the streak through yesterday and starts again after a gap', () => {
    expect(summarize(['2026-12-30', '2026-12-31'], '2027-01-01')).toEqual({ completed: 2, longest: 2, current: 2 });
    expect(summarize(['2026-12-30', '2026-12-31'], '2027-01-02').current).toBe(0);
  });
  it('handles leap days and rejects invalid calendar dates', () => {
    expect(yearWindow('2024-02-29')).toBe('2023-03-01');
    expect(DAY.safeParse('2025-02-29').success).toBe(false);
  });
});
