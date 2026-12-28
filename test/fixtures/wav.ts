/**
 * Minimal WAV reading and writing for tests: PCM 16/24/32-bit and 32-bit float, any channel count.
 * Reading returns the first channel (where an instrument cable or a mono microphone usually is) unless asked for another.
 */

export interface Wav {
  sampleRate: number;
  channels: number;
  /** Of one channel, −1 … 1. */
  samples: Float32Array;
}

const DECODERS: Record<string, (view: DataView, at: number) => number> = {
  'pcm-16': (v, at) => v.getInt16(at, true) / 0x8000,
  'pcm-24': (v, at) => ((v.getUint8(at) | (v.getUint8(at + 1) << 8) | (v.getInt8(at + 2) << 16)) as number) / 0x800000,
  'pcm-32': (v, at) => v.getInt32(at, true) / 0x80000000,
  'float-32': (v, at) => v.getFloat32(at, true),
};
const FORMATS: Record<number, string> = { 1: 'pcm', 3: 'float', 0xfffe: 'pcm' };

export function readWav(bytes: ArrayBuffer | Uint8Array, channel = 0): Wav {
  const buffer = bytes instanceof Uint8Array ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) : bytes;
  const view = new DataView(buffer);
  const tag = (at: number) => String.fromCharCode(...new Uint8Array(buffer, at, 4));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') {
    throw new Error('Not a WAV file');
  }
  let format = '';
  let channels = 1;
  let sampleRate = 0;
  let bits = 16;
  for (let at = 12; at + 8 <= view.byteLength;) {
    const id = tag(at);
    const size = view.getUint32(at + 4, true);
    const body = at + 8;
    if (id === 'fmt ') {
      format = FORMATS[view.getUint16(body, true)] ?? '';
      channels = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
      bits = view.getUint16(body + 14, true);
    } else if (id === 'data') {
      const decode = DECODERS[`${format}-${bits}`];
      if (!decode) {
        throw new Error(`Unsupported WAV format: ${format || 'unknown'} ${bits} bit`);
      }
      const frame = (bits / 8) * channels;
      const samples = new Float32Array(Math.floor(size / frame));
      for (let i = 0; i < samples.length; i++) {
        samples[i] = decode(view, body + i * frame + channel * (bits / 8));
      }
      return { sampleRate, channels, samples };
    }
    at = body + size + (size % 2); // chunks are padded to even sizes
  }
  throw new Error('WAV file has no data');
}

/** 16-bit mono PCM. */
export function writeWav(samples: ArrayLike<number>, sampleRate: number): Uint8Array {
  const data = new DataView(new ArrayBuffer(samples.length * 2));
  for (let i = 0; i < samples.length; i++) {
    data.setInt16(i * 2, Math.round(Math.max(-1, Math.min(1, samples[i]!)) * 0x7fff), true);
  }
  const header = new DataView(new ArrayBuffer(44));
  const text = (at: number, s: string) => [...s].forEach((c, i) => header.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  header.setUint32(4, 36 + data.byteLength, true);
  text(8, 'WAVEfmt ');
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true); // PCM
  header.setUint16(22, 1, true); // mono
  header.setUint32(24, sampleRate, true);
  header.setUint32(28, sampleRate * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  text(36, 'data');
  header.setUint32(40, data.byteLength, true);
  const out = new Uint8Array(44 + data.byteLength);
  out.set(new Uint8Array(header.buffer), 0);
  out.set(new Uint8Array(data.buffer), 44);
  return out;
}
