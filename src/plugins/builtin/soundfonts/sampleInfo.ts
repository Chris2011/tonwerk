/** What the file of a sample says of itself. Loops in frames. */
export interface SampleInfo {
  rate: number;
  root?: number;
  loop?: { start: number; end: number };
}

const RATE = 44_100;

/** Reads the head of a WAV, FLAC or Ogg Vorbis file; of others the usual rate is taken. */
export function sampleInfo(data: ArrayBuffer): SampleInfo {
  const view = new DataView(data);
  const id = (at: number) => (at + 4 <= data.byteLength ? view.getUint32(at) : 0);
  if (id(0) === 0x664c6143 /* fLaC */ && data.byteLength > 21) {
    return { rate: view.getUint32(18) >>> 12 || RATE };
  }
  if (id(0) === 0x4f676753 /* OggS */ && data.byteLength > 44) {
    return { rate: view.getUint32(40, true) || RATE };
  }
  const info: SampleInfo = { rate: RATE };
  if (id(0) !== 0x52494646 /* RIFF */) {
    return info;
  }
  for (let at = 12; at + 8 <= data.byteLength;) {
    const size = view.getUint32(at + 4, true);
    const whole = at + 8 + size <= data.byteLength;
    if (id(at) === 0x666d7420 /* fmt */ && whole) {
      info.rate = view.getUint32(at + 12, true) || RATE;
    } else if (id(at) === 0x736d706c /* smpl */ && whole && size >= 36) {
      info.root = view.getUint32(at + 20, true);
      if (view.getUint32(at + 36, true) && size >= 60) {
        info.loop = { start: view.getUint32(at + 52, true), end: view.getUint32(at + 56, true) };
      }
    }
    at += 8 + size + (size & 1);
  }
  return info;
}
