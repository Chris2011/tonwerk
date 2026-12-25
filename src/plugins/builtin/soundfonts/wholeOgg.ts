/** The checksum of an Ogg page (CRC-32, polynomial 04c11db7, not reflected). */
function checksum(page: Uint8Array): number {
  let crc = 0;
  for (const byte of page) {
    crc ^= byte << 24;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x80000000 ? (crc << 1) ^ 0x04c11db7 : crc << 1;
    }
  }
  return crc >>> 0;
}

/**
 * An Ogg Vorbis file of which browsers decode all: Chrome leaves out the last few hundred frames, and gives up on a
 * file that has no more than those – but the samples of a `.sf3` often only loop one wave at their very end. So the
 * file is made to say it is longer (its last page holds the length). What comes after the real end is the encoder's
 * filling: a few hundredths of a second at most, which a loop never reaches.
 */
export function wholeOgg(ogg: ArrayBuffer): ArrayBuffer {
  const view = new DataView(ogg);
  let last = 0;
  for (let at = 0; at + 27 <= ogg.byteLength && view.getUint32(at) === 0x4f676753 /* OggS */;) {
    last = at;
    const segments = view.getUint8(at + 26);
    at += 27 + segments;
    for (let s = 0; s < segments && last + 27 + s < ogg.byteLength; s++) {
      at += view.getUint8(last + 27 + s);
    }
  }
  if (ogg.byteLength < last + 27 || view.getUint32(last) !== 0x4f676753) {
    return ogg;
  }
  const longer = new DataView(ogg.slice(0));
  longer.setUint32(last + 6, view.getUint32(last + 6, true) + 4096, true);
  longer.setUint32(last + 22, 0, true);
  longer.setUint32(last + 22, checksum(new Uint8Array(longer.buffer, last)), true);
  return longer.buffer;
}
