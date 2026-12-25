import { oggChecksum } from '@/plugin-api';

/** Opus in Ogg counts its time at this rate, whatever the sound was (RFC 7845). */
export const OPUS_RATE = 48_000;
/** Frames the encoder needs to get going, left out when played: what libopus says of itself. */
export const PRE_SKIP = 312;
/** Packets on a page: about a second, and few enough for the 255 pieces a page may have. */
const A_PAGE = 50;

const text = (value: string) => new TextEncoder().encode(value);

function headOf(channels: number): Uint8Array {
  const head = new Uint8Array(19);
  const view = new DataView(head.buffer);
  head.set(text('OpusHead'));
  view.setUint8(8, 1);
  view.setUint8(9, channels);
  view.setUint16(10, PRE_SKIP, true);
  view.setUint32(12, OPUS_RATE, true);
  return head;
}

function tags(): Uint8Array {
  const vendor = text('Tonwerk');
  const out = new Uint8Array(8 + 4 + vendor.length + 4);
  out.set(text('OpusTags'));
  new DataView(out.buffer).setUint32(8, vendor.length, true);
  out.set(vendor, 12);
  return out;
}

/**
 * Opus packets as an Ogg file (RFC 3533, RFC 7845). `frames`: how long the sound is; what the encoder added behind it is
 * cut off by the time on the last page. `head`: the encoder's own header, when it gives one.
 */
export function oggOpus(
  packets: readonly { data: Uint8Array; frames: number }[],
  { channels, frames, head = headOf(channels) }: { channels: number; frames: number; head?: Uint8Array },
): Uint8Array<ArrayBuffer>[] {
  const pages: Uint8Array<ArrayBuffer>[] = [];
  /** `flags`: 2 the first page, 4 the last. */
  function page(content: readonly Uint8Array[], granule: number, flags: number): void {
    // each packet in pieces of 255 bytes, ended by a shorter one
    const lacing = content.flatMap(({ length }) => [...Array<number>(Math.floor(length / 255)).fill(255), length % 255]);
    const out = new Uint8Array(27 + lacing.length + content.reduce((sum, c) => sum + c.length, 0));
    const view = new DataView(out.buffer);
    out.set(text('OggS'));
    view.setUint8(5, flags);
    view.setBigUint64(6, BigInt(granule), true);
    view.setUint32(14, 1, true); // which stream: there is only one
    view.setUint32(18, pages.length, true);
    view.setUint8(26, lacing.length);
    out.set(lacing, 27);
    let at = 27 + lacing.length;
    for (const packet of content) {
      out.set(packet, at);
      at += packet.length;
    }
    view.setUint32(22, oggChecksum(out), true);
    pages.push(out);
  }
  page([head], 0, 2);
  page([tags()], 0, 0);
  const end = new DataView(head.buffer, head.byteOffset).getUint16(10, true) + frames;
  let time = 0;
  for (let i = 0; i < packets.length && time < end; i += A_PAGE) {
    const some: Uint8Array[] = [];
    for (const packet of packets.slice(i, i + A_PAGE)) {
      if (time < end) {
        some.push(packet.data);
        time += packet.frames;
      }
    }
    const last = time >= end || i + A_PAGE >= packets.length;
    page(some, Math.min(time, end), last ? 4 : 0);
  }
  return pages;
}
