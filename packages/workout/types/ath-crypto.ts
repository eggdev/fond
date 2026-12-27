const SHA256_K_HEX =
  '428a2f9871374491b5c0fbcfe9b5dba53956c25b59f111f1923f82a4ab1c5ed5' +
  'd807aa9812835b01243185be550c7dc372be5d7480deb1fe9bdc06a7c19bf174' +
  'e49b69c1efbe47860fc19dc6240ca1cc2de92c6f4a7484aa5cb0a9dc76f988da' +
  '983e5152a831c66db00327c8bf597fc7c6e00bf3d5a7914706ca635114292967' +
  '27b70a852e1b21384d2c6dfc53380d13650a7354766a0abb81c2c92e92722c85' +
  'a2bfe8a1a81a664bc24b8b70c76c51a3d192e819d6990624f40e3585106aa070' +
  '19a4c1161e376c082748774c34b0bcb5391c0cb34ed8aa4a5b9cca4f682e6ff3' +
  '748f82ee78a5636f84c878148cc7020890befffaa4506cebbef9a3f7c67178f2';

const SHA256_INIT_HEX = '6a09e667bb67ae853c6ef372a54ff53a510e527f9b05688c1f83d9ab5be0cd19';

function decodeHexWords(hex: string): Uint32Array {
  const count = hex.length / 8;
  const out = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    out[i] = Number.parseInt(hex.slice(i * 8, i * 8 + 8), 16) >>> 0;
  }
  return out;
}

const SHA256_K = decodeHexWords(SHA256_K_HEX);
const SHA256_INIT = decodeHexWords(SHA256_INIT_HEX);
const TWO_POW_32 = 4_294_967_296;
const MAX_UUID_MS = 281_474_976_710_655;
const MIN_DOS_MS = 315_532_800_000;
const CRC32_POLY = 3_988_292_384;
const CRC32_MASK = 4_294_967_295;
const ZIP_LOCAL_SIG = 67_324_752;
const ZIP_CENTRAL_SIG = 33_639_248;
const ZIP_EOCD_SIG = 101_010_256;
const ZIP_UTF8_FLAG = 2048;

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

/** Pure FIPS 180-4 SHA-256 digest over raw bytes, safe in every JS/Hermes runtime. */
export function sha256Bytes(data: Uint8Array): Uint8Array {
  let h0 = SHA256_INIT[0] ?? 0;
  let h1 = SHA256_INIT[1] ?? 0;
  let h2 = SHA256_INIT[2] ?? 0;
  let h3 = SHA256_INIT[3] ?? 0;
  let h4 = SHA256_INIT[4] ?? 0;
  let h5 = SHA256_INIT[5] ?? 0;
  let h6 = SHA256_INIT[6] ?? 0;
  let h7 = SHA256_INIT[7] ?? 0;

  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[data.length] = 128;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / TWO_POW_32), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const w15 = w[i - 15] ?? 0;
      const w2 = w[i - 2] ?? 0;
      const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3);
      const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10);
      w[i] = ((w[i - 16] ?? 0) + s0 + (w[i - 7] ?? 0) + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + (SHA256_K[i] ?? 0) + (w[i] ?? 0)) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) {
    out += byte.toString(16).padStart(2, '0');
  }
  return out;
}

export function sha256Hex(bytes: Uint8Array): string {
  return bytesToHex(sha256Bytes(bytes));
}

export function utf8Bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/**
 * Deterministic RFC 9562 UUIDv7 derived from `(timestampMs, seedKey)`.
 * Re-exporting the same Fond athlete or session yields the exact same IDs so
 * `ath import` merges revisions cleanly without duplicate records.
 */
export function uuidV7FromSeed(timestampMs: number, seedKey: string): string {
  const clampedMs = Math.max(0, Math.min(MAX_UUID_MS, Math.trunc(timestampMs)));
  const hash = sha256Bytes(utf8Bytes(seedKey));
  const raw = new Uint8Array(16);

  const high16 = Math.floor(clampedMs / TWO_POW_32);
  const low32 = clampedMs >>> 0;
  raw[0] = (high16 >>> 8) & 255;
  raw[1] = high16 & 255;
  raw[2] = (low32 >>> 24) & 255;
  raw[3] = (low32 >>> 16) & 255;
  raw[4] = (low32 >>> 8) & 255;
  raw[5] = low32 & 255;

  for (let i = 6; i < 16; i++) {
    raw[i] = hash[i - 6] ?? 0;
  }
  raw[6] = ((raw[6] ?? 0) & 15) | 112;
  raw[8] = ((raw[8] ?? 0) & 63) | 128;

  const hex = bytesToHex(raw);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/** Formats milliseconds since Unix epoch as canonical ATH ISO 8601 UTC (`YYYY-MM-DDTHH:mm:ss.SSSZ`). */
export function isoUtcMillis(timestampMs: number): string {
  return new Date(Math.max(0, Math.trunc(timestampMs))).toISOString();
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) === 0 ? c >>> 1 : CRC32_POLY ^ (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = CRC32_MASK;
  for (const byte of bytes) {
    crc = (CRC32_TABLE[(crc ^ byte) & 255] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ CRC32_MASK) >>> 0;
}

function dosDateTime(timestampMs: number): { readonly dosTime: number; readonly dosDate: number } {
  const d = new Date(Math.max(MIN_DOS_MS, Math.trunc(timestampMs)));
  const year = Math.max(1980, Math.min(2107, d.getUTCFullYear()));
  const dosDate = ((year - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
  const dosTime =
    (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | Math.floor(d.getUTCSeconds() / 2);
  return { dosTime, dosDate };
}

export type ZipEntryInput = {
  readonly name: string;
  readonly bytes: Uint8Array;
};

/** Builds a standard PKZIP archive (STORE method 0) containing the ATH package files. */
export function buildStoredZip(
  entries: ReadonlyArray<ZipEntryInput>,
  modifiedAtMs: number,
): Uint8Array {
  const { dosTime, dosDate } = dosDateTime(modifiedAtMs);
  const prepared = entries.map((entry) => ({
    nameBytes: utf8Bytes(entry.name),
    dataBytes: entry.bytes,
    crc: crc32(entry.bytes),
  }));

  let localTotal = 0;
  let centralTotal = 0;
  for (const item of prepared) {
    localTotal += 30 + item.nameBytes.length + item.dataBytes.length;
    centralTotal += 46 + item.nameBytes.length;
  }
  const out = new Uint8Array(localTotal + centralTotal + 22);
  const view = new DataView(out.buffer);

  let localOffset = 0;
  const offsets: number[] = [];
  for (const item of prepared) {
    offsets.push(localOffset);
    view.setUint32(localOffset, ZIP_LOCAL_SIG, true);
    view.setUint16(localOffset + 4, 20, true);
    view.setUint16(localOffset + 6, ZIP_UTF8_FLAG, true);
    view.setUint16(localOffset + 8, 0, true);
    view.setUint16(localOffset + 10, dosTime, true);
    view.setUint16(localOffset + 12, dosDate, true);
    view.setUint32(localOffset + 14, item.crc, true);
    view.setUint32(localOffset + 18, item.dataBytes.length, true);
    view.setUint32(localOffset + 22, item.dataBytes.length, true);
    view.setUint16(localOffset + 26, item.nameBytes.length, true);
    view.setUint16(localOffset + 28, 0, true);
    out.set(item.nameBytes, localOffset + 30);
    out.set(item.dataBytes, localOffset + 30 + item.nameBytes.length);
    localOffset += 30 + item.nameBytes.length + item.dataBytes.length;
  }

  let centralOffset = localOffset;
  for (let i = 0; i < prepared.length; i++) {
    const item = prepared[i];
    if (!item) {
      continue;
    }
    view.setUint32(centralOffset, ZIP_CENTRAL_SIG, true);
    view.setUint16(centralOffset + 4, 20, true);
    view.setUint16(centralOffset + 6, 20, true);
    view.setUint16(centralOffset + 8, ZIP_UTF8_FLAG, true);
    view.setUint16(centralOffset + 10, 0, true);
    view.setUint16(centralOffset + 12, dosTime, true);
    view.setUint16(centralOffset + 14, dosDate, true);
    view.setUint32(centralOffset + 16, item.crc, true);
    view.setUint32(centralOffset + 20, item.dataBytes.length, true);
    view.setUint32(centralOffset + 24, item.dataBytes.length, true);
    view.setUint16(centralOffset + 28, item.nameBytes.length, true);
    view.setUint16(centralOffset + 30, 0, true);
    view.setUint16(centralOffset + 32, 0, true);
    view.setUint16(centralOffset + 34, 0, true);
    view.setUint16(centralOffset + 36, 0, true);
    view.setUint32(centralOffset + 38, 0, true);
    view.setUint32(centralOffset + 42, offsets[i] ?? 0, true);
    out.set(item.nameBytes, centralOffset + 46);
    centralOffset += 46 + item.nameBytes.length;
  }

  view.setUint32(centralOffset, ZIP_EOCD_SIG, true);
  view.setUint16(centralOffset + 4, 0, true);
  view.setUint16(centralOffset + 6, 0, true);
  view.setUint16(centralOffset + 8, prepared.length, true);
  view.setUint16(centralOffset + 10, prepared.length, true);
  view.setUint32(centralOffset + 12, centralTotal, true);
  view.setUint32(centralOffset + 16, localTotal, true);
  view.setUint16(centralOffset + 20, 0, true);
  return out;
}

type DeflateStreamLike = {
  readonly readable: ReadableStream<Uint8Array>;
  readonly writable: WritableStream<Uint8Array>;
};

function isDeflateStreamLike(value: unknown): value is DeflateStreamLike {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const readable: unknown = Reflect.get(value, 'readable');
  const writable: unknown = Reflect.get(value, 'writable');
  return (
    typeof readable === 'object' &&
    readable !== null &&
    typeof writable === 'object' &&
    writable !== null
  );
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array | null> {
  const DecompressCtor: unknown = Reflect.get(globalThis, 'DecompressionStream');
  if (typeof DecompressCtor !== 'function') {
    return null;
  }
  try {
    const rawStream: unknown = Reflect.construct(DecompressCtor, ['deflate-raw']);
    if (!isDeflateStreamLike(rawStream)) {
      return null;
    }
    const writer = rawStream.writable.getWriter();
    const reader = rawStream.readable.getReader();
    const writeTask = (async () => {
      await writer.write(compressed);
      await writer.close();
    })();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const step = await reader.read();
      if (step.done) {
        break;
      }
      chunks.push(step.value);
      total += step.value.length;
    }
    await writeTask;
    const merged = new Uint8Array(total);
    let pos = 0;
    for (const chunk of chunks) {
      merged.set(chunk, pos);
      pos += chunk.length;
    }
    return merged;
  } catch {
    return null;
  }
}

/** Extracts text files (`athlete.ath.json` and `export-manifest.json`) from a `.zip` package. */
export async function extractFilesFromZip(
  zipBytes: Uint8Array,
): Promise<ReadonlyMap<string, Uint8Array> | null> {
  if (zipBytes.length < 22) {
    return null;
  }
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  if (view.getUint32(0, true) !== ZIP_LOCAL_SIG) {
    return null;
  }
  let eocdOffset = -1;
  const minEocd = Math.max(0, zipBytes.length - 65_557);
  for (let pos = zipBytes.length - 22; pos >= minEocd; pos--) {
    if (view.getUint32(pos, true) === ZIP_EOCD_SIG) {
      eocdOffset = pos;
      break;
    }
  }
  if (eocdOffset === -1) {
    return null;
  }

  const entryCount = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder();
  const files = new Map<string, Uint8Array>();

  for (let i = 0; i < entryCount && cdOffset + 46 <= zipBytes.length; i++) {
    if (view.getUint32(cdOffset, true) !== ZIP_CENTRAL_SIG) {
      break;
    }
    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localOffset = view.getUint32(cdOffset + 42, true);
    const rawName = decoder.decode(zipBytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (localOffset + 30 > zipBytes.length || view.getUint32(localOffset, true) !== ZIP_LOCAL_SIG) {
      continue;
    }
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    if (dataStart + compSize > zipBytes.length) {
      continue;
    }
    const slice = zipBytes.subarray(dataStart, dataStart + compSize);
    const cleanName = rawName.replace(/^[^/]+\/(?=(?:athlete\.ath|export-manifest)\.json$)/u, '');
    if (method === 0) {
      files.set(cleanName, new Uint8Array(slice));
    } else if (method === 8) {
      const inflated = await inflateRawBytes(slice);
      if (inflated !== null) {
        files.set(cleanName, inflated);
      }
    }
  }
  return files;
}
