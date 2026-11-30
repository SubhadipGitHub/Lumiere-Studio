import { describe, expect, it } from 'vitest';
import { escapeHtml, mulberry32, randomId, randomSeed, relativeTime, slugify } from '../../src/core/util.js';

describe('escapeHtml', () => {
  it('escapes every HTML-significant character', () => {
    expect(escapeHtml(`<img src=x onerror="a('b')">&`)).toBe('&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
  });
  it('stringifies non-strings', () => {
    expect(escapeHtml(42)).toBe('42');
  });
});

describe('slugify', () => {
  it('makes ASCII file-name stems', () => {
    expect(slugify('Aarav & Diya')).toBe('aarav-and-diya');
    expect(slugify('  Zoë   Café!! ')).toBe('zoe-cafe');
  });
  it('falls back for names with no Latin letters', () => {
    expect(slugify('সুভদীপ ও স্নেহা')).toBe('lumiere-design');
    expect(slugify('', 'x')).toBe('x');
  });
  it('caps the length', () => {
    expect(slugify('a'.repeat(100)).length).toBe(48);
  });
});

describe('mulberry32', () => {
  it('is deterministic per seed and in [0, 1)', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    const seqA = Array.from({ length: 1000 }, a);
    expect(Array.from({ length: 1000 }, b)).toEqual(seqA);
    expect(seqA.every(v => v >= 0 && v < 1)).toBe(true);
  });
  it('differs between seeds', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
});

describe('random ids and seeds', () => {
  it('produces distinct ids and 32-bit seeds', () => {
    expect(randomId()).not.toBe(randomId());
    const seed = randomSeed();
    expect(Number.isInteger(seed) && seed >= 0 && seed <= 0xFFFFFFFF).toBe(true);
  });
});

describe('relativeTime', () => {
  const now = Date.UTC(2026, 11, 1, 12, 0, 0);
  it('formats past times', () => {
    expect(relativeTime(now - 10_000, now)).toBe('just now');
    expect(relativeTime(now - 2 * 3600_000, now)).toBe('2 hours ago');
    expect(relativeTime(now - 86400_000, now)).toBe('yesterday');
  });
});
