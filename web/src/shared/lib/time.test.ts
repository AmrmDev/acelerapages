import { describe, expect, it } from 'vitest';
import { isoWeek, localDay, localWeekday, weekLabel } from './time';

// The API counts days and ISO weeks in America/Sao_Paulo (UTC-3, no DST).
// Tests run with TZ=UTC so a machine-local bug would show.
describe('localDay (domain.LocalDay)', () => {
  it('is still the previous day in São Paulo before 03:00 UTC', () => {
    expect(localDay(new Date('2026-12-10T02:59:00Z'))).toBe('2026-12-09');
  });
  it('turns the day at 03:00 UTC', () => {
    expect(localDay(new Date('2026-12-10T03:00:00Z'))).toBe('2026-12-10');
  });
});

describe('isoWeek (domain.WeekOf)', () => {
  it('Sunday night in São Paulo is still the same ISO week', () => {
    // 2026-12-13 is a Sunday; 23:30 in SP = 02:30 UTC on Monday
    expect(isoWeek(new Date('2026-12-14T02:30:00Z'))).toBe('2026-W50');
  });
  it('Monday 00:00 in São Paulo starts the next week', () => {
    expect(isoWeek(new Date('2026-12-14T03:00:00Z'))).toBe('2026-W51');
  });
  it('handles the year boundary (ISO week-year)', () => {
    expect(isoWeek(new Date('2026-01-01T12:00:00Z'))).toBe('2026-W01'); // Thursday
    expect(isoWeek(new Date('2027-01-01T12:00:00Z'))).toBe('2026-W53'); // Friday, still 2026's last week
  });
  it('labels a week', () => {
    expect(weekLabel('2026-W05')).toBe('semana 5');
  });
});

describe('localWeekday', () => {
  it('is 1 on Monday and 7 on Sunday, in São Paulo', () => {
    expect(localWeekday(new Date('2026-12-14T12:00:00Z'))).toBe(1);
    expect(localWeekday(new Date('2026-12-14T02:00:00Z'))).toBe(7); // still Sunday in SP
  });
});
