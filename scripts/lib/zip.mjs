// 零依赖确定性 ZIP 打包器（UTF-8 路径字节序排序 + 固定 DOS 时间戳 1980-01-01 + Deflate）
import zlib from "node:zlib";

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * 将 `Map<string, Buffer>` 确定性打包为 ZIP Buffer（与 Rust `zip::ZipArchive` 完全兼容）。
 */
export function createDeterministicZip(fileMap) {
  const entries = [...fileMap.entries()].sort(([a], [b]) =>
    Buffer.compare(Buffer.from(a, "utf8"), Buffer.from(b, "utf8")),
  );

  // 固定 DOS 时间：1980-01-01 00:00:00（date=0x0021, time=0x0000），UTF-8 标志 bit 11 (0x0800)
  const DOS_TIME = 0x0000;
  const DOS_DATE = 0x0021;
  const FLAGS = 0x0800;
  const METHOD_DEFLATE = 8;
  const UNIX_FILE_MODE = (0o100644 << 16) >>> 0;

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const [relPath, rawInput] of entries) {
    const raw = Buffer.isBuffer(rawInput) ? rawInput : Buffer.from(rawInput);
    const nameBuf = Buffer.from(relPath, "utf8");
    const compressed = zlib.deflateRawSync(raw, { level: 9 });
    const crc = crc32(raw);

    // Local file header (30 bytes + name + compressed data)
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4); // version needed 2.0
    lh.writeUInt16LE(FLAGS, 6);
    lh.writeUInt16LE(METHOD_DEFLATE, 8);
    lh.writeUInt16LE(DOS_TIME, 10);
    lh.writeUInt16LE(DOS_DATE, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(compressed.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    localParts.push(lh, nameBuf, compressed);

    // Central directory header (46 bytes + name)
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE((3 << 8) | 20, 4); // made by Unix, version 2.0
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(FLAGS, 8);
    ch.writeUInt16LE(METHOD_DEFLATE, 10);
    ch.writeUInt16LE(DOS_TIME, 12);
    ch.writeUInt16LE(DOS_DATE, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(compressed.length, 20);
    ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE(UNIX_FILE_MODE, 38);
    ch.writeUInt32LE(offset, 42);
    centralParts.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}
