import { describe, expect, it } from 'vitest';
import { SAMPLE_DAYS, addDays, countdownEyebrow, daysUntil, fillCountdown, hasCountdown, localIsoDate, toNumerals } from '../../src/model/countdown.js';

describe('countdown', () => {
  it('counts calendar days, never negative', () => {
    expect(daysUntil('2026-12-14', '2026-12-01')).toBe(13);
    expect(daysUntil('2026-12-14', '2026-12-14')).toBe(0);
    expect(daysUntil('2026-12-14', '2026-12-20')).toBe(0);
    expect(daysUntil('2027-01-02', '2026-12-30')).toBe(3);    // across a year
    expect(daysUntil('2028-03-01', '2028-02-28')).toBe(2);    // leap year
  });

  it('adds and subtracts days on calendar dates', () => {
    expect(addDays('2026-12-14', -14)).toBe('2026-11-30');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('formats local dates as YYYY-MM-DD', () => {
    expect(localIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('writes Bengali digits', () => {
    expect(toNumerals(1234567890, 'bengali')).toBe('১২৩৪৫৬৭৮৯০');
    expect(toNumerals(12, 'latin')).toBe('12');
  });

  it('fills {days} in any text, with the singular for one day', () => {
    const opts = { weddingDate: '2026-12-14', numerals: 'latin', asOf: '2026-12-01' };
    expect(fillCountdown('{days} DAYS TO FOREVER', opts)).toBe('13 DAYS TO FOREVER');
    expect(fillCountdown('Just {days} Days until “I do”', { ...opts, asOf: '2026-12-13' })).toBe('Just 1 Day until “I do”');
    expect(fillCountdown('{days} days, {days} nights', { ...opts, asOf: '2026-12-13' })).toBe('1 day, 1 nights');
    expect(fillCountdown('বিয়ের আর {days} দিন', { ...opts, numerals: 'bengali' })).toBe('বিয়ের আর ১৩ দিন');
    expect(fillCountdown('No token here', opts)).toBe('No token here');
  });

  it('shows a sample number until a date is set', () => {
    expect(fillCountdown('{days} DAYS TO FOREVER', { weddingDate: '' })).toBe(`${SAMPLE_DAYS} DAYS TO FOREVER`);
  });

  it('detects the token and offers a title per language', () => {
    expect(hasCountdown('x {days} y')).toBe(true);
    expect(hasCountdown('10 DAYS')).toBe(false);
    expect(hasCountdown(null)).toBe(false);
    expect(countdownEyebrow('latin')).toContain('{days}');
    expect(countdownEyebrow('bengali')).toMatch(/\{days\} দিন/);
  });
});
