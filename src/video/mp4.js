// Minimal MP4 (ISO BMFF) writer for ONE H.264 video track at a constant frame rate. Pure: unit-tested.
//
// Layout: ftyp, moov, mdat ("fast start": the index comes first, as Instagram and phones prefer),
// one chunk holding every frame in decode order. Frames must arrive in presentation order (no
// B-frames); encoder.js checks that before muxing.
//
// Box reference: ISO/IEC 14496-12 (ISO base media file format) and 14496-15 (avc1/avcC).

const text = new TextEncoder();
const u16 = n => Uint8Array.of((n >>> 8) & 0xff, n & 0xff);
const u32 = n => Uint8Array.of((n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff);
const fourcc = s => {
  if (!/^[\x20-\x7e]{4}$/.test(s)) throw new Error(`bad box type "${s}"`);
  return text.encode(s);
};
const zeros = n => new Uint8Array(n);

export function concatBytes(parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function box(type, ...parts) {
  const body = concatBytes(parts);
  return concatBytes([u32(8 + body.length), fourcc(type), body]);
}

function fullBox(type, version, flags, ...parts) {
  return box(type, Uint8Array.of(version, (flags >>> 16) & 0xff, (flags >>> 8) & 0xff, flags & 0xff), ...parts);
}

// Unity transform matrix (16.16 / 2.30 fixed point).
const MATRIX = [0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000].map(u32);

/**
 * @param {object} o
 * @param {number} o.width, o.height  coded size (even numbers)
 * @param {number} o.fps              constant frame rate
 * @param {Uint8Array} o.description  avcC record from VideoEncoder (decoderConfig.description, format 'avc')
 * @param {{data: Uint8Array, key: boolean}[]} o.samples  encoded frames in presentation order
 * @returns {Uint8Array} the .mp4 file
 */
export function muxH264({ width, height, fps, description, samples, timescale = 90000 }) {
  if (!samples.length) throw new Error('no frames to mux');
  if (!samples[0].key) throw new Error('the first frame must be a keyframe');
  if (!description || !description.length) throw new Error('missing avcC decoder configuration');
  if (width % 2 || height % 2) throw new Error('H.264 needs even dimensions');

  const frameDuration = Math.round(timescale / fps);
  const mediaDuration = frameDuration * samples.length;
  const movieTimescale = 1000;
  const movieDuration = Math.round((samples.length * 1000) / fps);

  const ftyp = box('ftyp', fourcc('isom'), u32(0x200), fourcc('isom'), fourcc('iso2'), fourcc('avc1'), fourcc('mp41'));

  const mvhd = fullBox('mvhd', 0, 0,
    u32(0), u32(0), u32(movieTimescale), u32(movieDuration),
    u32(0x00010000), u16(0x0100), zeros(10), ...MATRIX, zeros(24), u32(2));

  // flags 3 = track enabled + in movie
  const tkhd = fullBox('tkhd', 0, 3,
    u32(0), u32(0), u32(1), u32(0), u32(movieDuration), zeros(8),
    u16(0), u16(0), u16(0), u16(0), ...MATRIX, u32(width * 65536), u32(height * 65536));

  const mdhd = fullBox('mdhd', 0, 0, u32(0), u32(0), u32(timescale), u32(mediaDuration), u16(0x55c4) /* 'und' */, u16(0));
  const hdlr = fullBox('hdlr', 0, 0, u32(0), fourcc('vide'), zeros(12), text.encode('VideoHandler\0'));
  const vmhd = fullBox('vmhd', 0, 1, zeros(8));
  const dinf = box('dinf', fullBox('dref', 0, 0, u32(1), fullBox('url ', 0, 1)));

  // VisualSampleEntry: reserved(6) data_ref(2) | pre_defined/reserved(16) | w h | 72dpi 72dpi |
  // reserved(4) frame_count(2) compressorname(32) depth(2) pre_defined(2) | avcC pasp
  const avc1 = box('avc1',
    zeros(6), u16(1), zeros(16), u16(width), u16(height),
    u32(0x00480000), u32(0x00480000), u32(0), u16(1), zeros(32), u16(0x0018), u16(0xffff),
    box('avcC', description),
    box('pasp', u32(1), u32(1)));

  const keyframes = [];
  samples.forEach((s, i) => { if (s.key) keyframes.push(i + 1); });
  let payloadSize = 0;
  samples.forEach(s => { payloadSize += s.data.length; });
  if (payloadSize + 8 > 0xffffffff) throw new Error('video too large for a 32-bit mdat');

  const stbl = chunkOffset => box('stbl',
    fullBox('stsd', 0, 0, u32(1), avc1),
    fullBox('stts', 0, 0, u32(1), u32(samples.length), u32(frameDuration)),
    fullBox('stss', 0, 0, u32(keyframes.length), ...keyframes.map(u32)),
    fullBox('stsc', 0, 0, u32(1), u32(1), u32(samples.length), u32(1)),
    fullBox('stsz', 0, 0, u32(0), u32(samples.length), ...samples.map(s => u32(s.data.length))),
    fullBox('stco', 0, 0, u32(1), u32(chunkOffset)));

  const moovFor = chunkOffset => box('moov', mvhd,
    box('trak', tkhd, box('mdia', mdhd, hdlr, box('minf', vmhd, dinf, stbl(chunkOffset)))));

  // moov's size doesn't depend on the offset value, so measure it once, then write the real offset.
  const dataOffset = ftyp.length + moovFor(0).length + 8;
  return concatBytes([ftyp, moovFor(dataOffset), u32(payloadSize + 8), fourcc('mdat'), ...samples.map(s => s.data)]);
}

// Reads the box tree (for tests and diagnostics): [{ type, start, size, children? }].
const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'dinf']);
export function readBoxes(bytes, start = 0, end = bytes.length) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const boxes = [];
  let p = start;
  while (p + 8 <= end) {
    const size = view.getUint32(p);
    const type = String.fromCharCode(bytes[p + 4], bytes[p + 5], bytes[p + 6], bytes[p + 7]);
    if (size < 8 || p + size > end) throw new Error(`corrupt box ${type} at ${p}`);
    const entry = { type, start: p, size };
    if (CONTAINERS.has(type)) entry.children = readBoxes(bytes, p + 8, p + size);
    boxes.push(entry);
    p += size;
  }
  return boxes;
}
