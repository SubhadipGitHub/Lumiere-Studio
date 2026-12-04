import { describe, expect, it } from 'vitest';
import { muxH264, readBoxes } from '../../src/video/mp4.js';
import { DOC_MIGRATIONS, DOC_SCHEMA_VERSION, migrateDoc, sanitizeDoc } from '../../src/model/schema.js';

// Real browser output is verified end to end in the smoke test (mediabunny parses a WebCodecs
// MP4). Here: the container structure, with synthetic frames.
const AVCC = Uint8Array.from([1, 0x64, 0x00, 0x28, 0xff, 0xe1, 0x00, 0x04, 0x67, 0x64, 0x00, 0x28, 0x01, 0x00, 0x02, 0x68, 0xee]);
const frames = n => Array.from({ length: n }, (_, i) => ({ data: Uint8Array.from({ length: 10 + i }, (_, j) => (i * 7 + j) & 0xff), key: i % 4 === 0 }));

const find = (boxes, path) => {
  let level = boxes;
  let found = null;
  for (const type of path.split('/')) {
    found = level.find(b => b.type === type);
    if (!found) return null;
    level = found.children || [];
  }
  return found;
};
const u32At = (bytes, at) => new DataView(bytes.buffer, bytes.byteOffset).getUint32(at);

describe('muxH264', () => {
  const samples = frames(9);
  const mp4 = muxH264({ width: 1080, height: 1920, fps: 30, description: AVCC, samples });
  const boxes = readBoxes(mp4);

  it('writes ftyp, moov, mdat in "fast start" order', () => {
    expect(boxes.map(b => b.type)).toEqual(['ftyp', 'moov', 'mdat']);
    expect(String.fromCharCode(...mp4.slice(8, 12))).toBe('isom');
  });

  it('points stco at the first frame byte and sizes match the payload', () => {
    const mdat = find(boxes, 'mdat');
    const stco = find(boxes, 'moov/trak/mdia/minf/stbl/stco');
    expect(u32At(mp4, stco.start + 16)).toBe(mdat.start + 8);
    const payload = samples.reduce((n, s) => n + s.data.length, 0);
    expect(mdat.size).toBe(payload + 8);
    expect(mp4.slice(mdat.start + 8, mdat.start + 8 + samples[0].data.length)).toEqual(samples[0].data);
  });

  it('records every frame size, keyframe and the duration', () => {
    const stsz = find(boxes, 'moov/trak/mdia/minf/stbl/stsz');
    expect(u32At(mp4, stsz.start + 16)).toBe(9);
    expect(u32At(mp4, stsz.start + 20)).toBe(samples[0].data.length);
    const stss = find(boxes, 'moov/trak/mdia/minf/stbl/stss');
    expect(u32At(mp4, stss.start + 12)).toBe(3); // frames 1, 5, 9
    expect([0, 1, 2].map(i => u32At(mp4, stss.start + 16 + i * 4))).toEqual([1, 5, 9]);
    const stts = find(boxes, 'moov/trak/mdia/minf/stbl/stts');
    expect(u32At(mp4, stts.start + 16)).toBe(9);
    expect(u32At(mp4, stts.start + 20)).toBe(3000); // 90 kHz / 30 fps
    const mvhd = find(boxes, 'moov/mvhd');
    expect(u32At(mp4, mvhd.start + 24)).toBe(300); // 9 frames at 30 fps = 300 ms
  });

  it('declares the track size and embeds the avcC record', () => {
    const tkhd = find(boxes, 'moov/trak/tkhd');
    expect(u32At(mp4, tkhd.start + 84) / 65536).toBe(1080);
    expect(u32At(mp4, tkhd.start + 88) / 65536).toBe(1920);
    const text = String.fromCharCode(...mp4.slice(0, 2000));
    expect(text).toContain('avc1');
    expect(text).toContain('avcC');
  });

  it('rejects input it cannot represent correctly', () => {
    expect(() => muxH264({ width: 1080, height: 1920, fps: 30, description: AVCC, samples: [] })).toThrow();
    expect(() => muxH264({ width: 1080, height: 1920, fps: 30, description: AVCC, samples: [{ data: new Uint8Array(3), key: false }] })).toThrow(/keyframe/);
    expect(() => muxH264({ width: 1081, height: 1920, fps: 30, description: AVCC, samples })).toThrow(/even/);
    expect(() => muxH264({ width: 1080, height: 1920, fps: 30, description: null, samples })).toThrow(/avcC/);
  });

  it('reports corrupt boxes', () => {
    const broken = mp4.slice(0, 40);
    expect(() => readBoxes(broken)).toThrow(/corrupt/);
  });
});

describe('schema v2 (seamless loop)', () => {
  it('migrates v1 designs through every step to the current version', () => {
    expect(DOC_SCHEMA_VERSION).toBe(4);
    const migrated = migrateDoc({ motion: { duration: 10 } }, 1);
    expect(migrated.motion).toEqual({ duration: 10, loop: false });                 // v1 -> v2
    expect(migrated.quote).toEqual({ weddingDate: '', numerals: 'latin' });           // v2 -> v3
    expect(migrated.effects).toEqual({ layerEffect: 'none', layerStrength: 0.6 });    // v3 -> v4
    expect(DOC_MIGRATIONS[1]('not an object')).toBe('not an object');
    expect(migrateDoc({}, 1).motion.loop).toBe(false);
  });

  it('keeps a valid loop flag and rejects junk', () => {
    expect(sanitizeDoc({ motion: { loop: true } }).doc.motion.loop).toBe(true);
    const junk = sanitizeDoc({ motion: { loop: 'yes' } });
    expect(junk.doc.motion.loop).toBe(false);
    expect(junk.issues).toBe(1);
  });
});
