// Wedding-date countdown. Pure: unit-tested.
//
// Any quote line may contain {days}; it becomes the number of days from `asOf` until the wedding
// date, in Latin or Bengali digits. With no date set yet, a sample number is shown so designs and
// presets still read naturally. Dates are 'YYYY-MM-DD' calendar dates (no time zones involved).

export const COUNTDOWN_TOKEN = '{days}';
export const SAMPLE_DAYS = 10;
const BENGALI_DIGITS = '০১২৩৪৫৬৭৮৯';
const DAY_MS = 86400000;

const utc = iso => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));

// Today (or `date`) as a local calendar date.
export function localIsoDate(date = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(iso, days) {
  return new Date(utc(iso) + days * DAY_MS).toISOString().slice(0, 10);
}

// Whole days from asOf to the wedding (0 on the day, and after it).
export function daysUntil(weddingDate, asOf) {
  return Math.max(0, Math.round((utc(weddingDate) - utc(asOf)) / DAY_MS));
}

export function toNumerals(n, numerals = 'latin') {
  const s = String(n);
  return numerals === 'bengali' ? s.replace(/\d/g, d => BENGALI_DIGITS[d]) : s;
}

export const hasCountdown = text => typeof text === 'string' && text.includes(COUNTDOWN_TOKEN);

// Replaces {days}; "1 DAYS" becomes "1 DAY" (keeping the word's case).
export function fillCountdown(text, { weddingDate = '', numerals = 'latin', asOf = localIsoDate() } = {}) {
  if (!hasCountdown(text)) return text;
  const days = weddingDate ? daysUntil(weddingDate, asOf) : SAMPLE_DAYS;
  let out = text.split(COUNTDOWN_TOKEN).join(toNumerals(days, numerals));
  if (days === 1 && numerals !== 'bengali') out = out.replace(/\b1 (DAYS|Days|days)\b/g, (m, word) => `1 ${word.slice(0, -1)}`);
  return out;
}

// The countdown line the "Use countdown" button inserts, in the chosen numerals' language.
export const countdownEyebrow = numerals => (numerals === 'bengali' ? 'বিয়ের আর {days} দিন' : '{days} DAYS TO FOREVER');
