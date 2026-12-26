import type { Sound } from '@/plugin-api';

/** What is used of the decoder (libav.js, `decoder/decoder.js`); pointers are numbers. */
export interface LibAv {
  mkreadaheadfile(name: string, file: Blob): Promise<void>;
  unlinkreadaheadfile(name: string): Promise<void>;
  ff_init_demuxer_file(name: string): Promise<[context: number, streams: Stream[]]>;
  ff_init_decoder(codec: number, options: { codecpar: number }): Promise<[codec: number, context: number, packet: number, frame: number]>;
  ff_read_frame_multi(
    context: number,
    packet: number,
    options: { limit: number },
  ): Promise<[result: number, packets: Record<number, unknown[]>]>;
  ff_decode_multi(
    context: number,
    packet: number,
    frame: number,
    packets: unknown[],
    options: { fin: boolean; ignoreErrors: boolean },
  ): Frame[] | Promise<Frame[]>;
}
interface Stream {
  index: number;
  codecpar: number;
  codec_type: number;
  codec_id: number;
}
type Samples = Uint8Array | Int16Array | Int32Array | Float32Array;
export interface Frame {
  /** One array a channel, or all channels in one, sample by sample. */
  data: Samples | Samples[];
  channels: number;
  nb_samples: number;
  sample_rate: number;
}

const AUDIO = 1;
const AGAIN = -6;
/** Packed bytes read before they are decoded. */
const PIECE = 256 * 1024;

/** Whole numbers to −1 … 1; floats are there already. */
function scaleOf(samples: Samples): [middle: number, top: number] {
  if (samples instanceof Uint8Array) {
    return [128, 128];
  }
  return samples instanceof Int16Array ? [0, 2 ** 15] : samples instanceof Int32Array ? [0, 2 ** 31] : [0, 1];
}

/** A frame as one array of floats a channel. */
export function channelsOf({ data, channels, nb_samples: frames }: Frame): Float32Array<ArrayBuffer>[] {
  return Array.from({ length: channels }, (_, c) => {
    const packed = !Array.isArray(data);
    const samples = packed ? data : data[c]!;
    const [middle, top] = scaleOf(samples);
    const out = new Float32Array(frames);
    for (let i = 0; i < frames; i++) {
      out[i] = (samples[packed ? i * channels + c : i]! - middle) / top;
    }
    return out;
  });
}

/** The first sound of a file: the file is read piece by piece, broken places are left out. Throws when it has none. */
export async function decode(av: LibAv, file: Blob, name: string): Promise<Sound> {
  await av.mkreadaheadfile(name, file);
  try {
    const [demuxer, streams] = await av.ff_init_demuxer_file(name);
    const stream = streams.find((s) => s.codec_type === AUDIO);
    if (!stream) {
      throw new Error('The file has no sound');
    }
    const [, decoder, packet, frame] = await av.ff_init_decoder(stream.codec_id, { codecpar: stream.codecpar });
    const pieces: Float32Array<ArrayBuffer>[][] = [];
    let sampleRate = 0;
    for (let more = true; more;) {
      const [result, packets] = await av.ff_read_frame_multi(demuxer, packet, { limit: PIECE });
      more = result === AGAIN;
      for (const got of await av.ff_decode_multi(decoder, packet, frame, packets[stream.index] ?? [], { fin: !more, ignoreErrors: true })) {
        sampleRate ||= got.sample_rate;
        // shortcut: a sound that changes its rate or channels on the way ends there; rare, and only in recorded broadcasts
        if (got.sample_rate === sampleRate && got.channels === (pieces[0]?.length ?? got.channels)) {
          pieces.push(channelsOf(got));
        }
      }
    }
    const length = pieces.reduce((sum, piece) => sum + piece[0]!.length, 0);
    const channels = (pieces[0] ?? []).map((_, c) => {
      const all = new Float32Array(length);
      let at = 0;
      for (const piece of pieces) {
        all.set(piece[c]!, at);
        at += piece[c]!.length;
      }
      return all;
    });
    return { sampleRate, channels };
  } finally {
    await av.unlinkreadaheadfile(name);
  }
}
