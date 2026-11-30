import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { ProjectError } from '../../src/io/errors.js';
import { crc32, createZip, readZip } from '../../src/io/zip.js';

const enc = new TextEncoder();
const dec = new TextDecoder();

describe('crc32', () => {
  it('matches the standard check values', () => {
    expect(crc32(enc.encode('123456789'))).toBe(0xCBF43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });
});

describe('createZip / readZip', () => {
  it('round-trips files byte for byte, including UTF-8 names', async () => {
    const photo = Uint8Array.from({ length: 5000 }, (_, i) => (i * 31) % 256);
    const zip = createZip([
      { name: 'manifest.json', data: enc.encode('{"ok":true}') },
      { name: 'photos/ছবি.jpg', data: photo }
    ]);
    const read = readZip(await zip.arrayBuffer());
    expect(read.names).toEqual(['manifest.json', 'photos/ছবি.jpg']);
    expect(dec.decode(await read.read('manifest.json'))).toBe('{"ok":true}');
    expect(await read.read('photos/ছবি.jpg')).toEqual(photo);
    expect(await read.read('missing.txt')).toBeNull();
  });

  it('reads deflated entries (projects re-zipped by an OS tool)', async () => {
    const data = enc.encode('hello hello hello hello hello');
    const zip = buildDeflatedZip('a.txt', data);
    const read = readZip(zip.buffer);
    expect(dec.decode(await read.read('a.txt'))).toBe('hello hello hello hello hello');
  });

  it('rejects files that are not ZIPs with a user-facing ProjectError', () => {
    expect(() => readZip(enc.encode('definitely not a zip file at all').buffer)).toThrow(ProjectError);
    expect(() => readZip(new ArrayBuffer(4))).toThrow(ProjectError);
  });

  it('rejects truncated archives', async () => {
    const zip = new Uint8Array(await createZip([{ name: 'a', data: enc.encode('abc') }]).arrayBuffer());
    const broken = zip.slice(10); // local header gone, offsets now wrong
    expect(() => readZip(broken.buffer)).toThrow(ProjectError);
  });
});

// Minimal single-entry ZIP with method 8 (deflate), as OS zip tools produce.
function buildDeflatedZip(name, data) {
  const nameBytes = enc.encode(name);
  const compressed = deflateRawSync(data);
  const crc = crc32(data);
  const local = new DataView(new ArrayBuffer(30));
  local.setUint32(0, 0x04034b50, true);
  local.setUint16(4, 20, true);
  local.setUint16(8, 8, true);
  local.setUint32(14, crc, true);
  local.setUint32(18, compressed.length, true);
  local.setUint32(22, data.length, true);
  local.setUint16(26, nameBytes.length, true);
  const central = new DataView(new ArrayBuffer(46));
  central.setUint32(0, 0x02014b50, true);
  central.setUint16(10, 8, true);
  central.setUint32(16, crc, true);
  central.setUint32(20, compressed.length, true);
  central.setUint32(24, data.length, true);
  central.setUint16(28, nameBytes.length, true);
  central.setUint32(42, 0, true);
  const cdOffset = 30 + nameBytes.length + compressed.length;
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, 1, true);
  end.setUint16(10, 1, true);
  end.setUint32(12, 46 + nameBytes.length, true);
  end.setUint32(16, cdOffset, true);
  const parts = [new Uint8Array(local.buffer), nameBytes, compressed, new Uint8Array(central.buffer), nameBytes, new Uint8Array(end.buffer)];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  parts.forEach(p => { out.set(p, offset); offset += p.length; });
  return out;
}
