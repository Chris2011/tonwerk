/** What a stored recording is made of: 32-bit float samples at the rate they were recorded with (ADR-007). */
export interface AudioFormat {
  sampleRate: number;
  channels: number;
}

/** Bytes before the samples. */
export const HEADER_BYTES = 44;
const SAMPLE_BYTES = 4;
const IEEE_FLOAT = 3;

export const bytesOf = (frames: number, { channels }: AudioFormat): number => frames * channels * SAMPLE_BYTES;

/** The header of a WAV file with this many frames. */
export function wavHeader(format: AudioFormat, frames: number): ArrayBuffer {
  const { sampleRate, channels } = format;
  const size = bytesOf(frames, format);
  const view = new DataView(new ArrayBuffer(HEADER_BYTES));
  const text = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, HEADER_BYTES - 8 + size, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, IEEE_FLOAT, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * SAMPLE_BYTES, true);
  view.setUint16(32, channels * SAMPLE_BYTES, true);
  view.setUint16(34, SAMPLE_BYTES * 8, true);
  text(36, 'data');
  view.setUint32(40, size, true);
  return view.buffer;
}

/** The format in a file's header, or undefined when it is none of ours. Its length is the file's: a crash leaves it unset. */
export function formatOf(header: ArrayBuffer): AudioFormat | undefined {
  if (header.byteLength < HEADER_BYTES) {
    return undefined;
  }
  const view = new DataView(header);
  const text = (at: number) => String.fromCharCode(...new Uint8Array(header, at, 4));
  const format = { sampleRate: view.getUint32(24, true), channels: view.getUint16(22, true) };
  const ours = text(0) === 'RIFF' && text(8) === 'WAVE' && view.getUint16(20, true) === IEEE_FLOAT && view.getUint16(34, true) === 32;
  return ours && format.channels > 0 && format.sampleRate > 0 ? format : undefined;
}

/** Whole frames in a file of this size. */
export const framesIn = (bytes: number, format: AudioFormat): number =>
  Math.max(0, Math.floor((bytes - HEADER_BYTES) / bytesOf(1, format)));

/** Samples as they lie in the file (frame by frame) → one array a channel. */
export function deinterleave(samples: Float32Array, channels: number): Float32Array<ArrayBuffer>[] {
  const frames = Math.floor(samples.length / channels);
  return Array.from({ length: channels }, (_, c) => {
    const out = new Float32Array(frames);
    for (let i = 0; i < frames; i++) {
      out[i] = samples[i * channels + c]!;
    }
    return out;
  });
}
