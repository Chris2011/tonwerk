/** Which part of the keyboard and which loudness a sample is for (0 … 127, both ends included). */
type Span = readonly [low: number, high: number];

/** One sound of a SoundFont ("Grand Piano"). */
export interface Preset {
  name: string;
  /** 128 holds the drum kits. */
  bank: number;
  /** 0 … 127; in bank 0 the General MIDI program. */
  program: number;
  /** The lowest and highest key that sound. */
  range: Span;
}

/** A sample as one preset plays it on some keys. Times in seconds. */
export interface Region {
  keys: Span;
  velocities: Span;
  sample: number;
  /** The key at which the sample plays as recorded, and by how much a key changes the pitch (cents, 100 as usual). */
  root: number;
  centsPerKey: number;
  /** Fine and coarse tuning together. */
  cents: number;
  /** Loops while the note sounds (`always`), only until it is let go of (`held`), or plays once. */
  loop?: 'always' | 'held';
  offset: number;
  loopStart: number;
  loopEnd: number;
  /** Gain, 0 … 1. */
  gain: number;
  /** -1 … 1. */
  pan: number;
  /** A low-pass (Hz) with its resonance (dB); none when it would let everything through. */
  filter?: { frequency: number; resonance: number };
  envelope: { delay: number; attack: number; hold: number; decay: number; /** dB below the peak. */ sustain: number; release: number };
  /** Hold and decay get shorter up the keyboard (timecents a key, from key 60). */
  holdPerKey: number;
  decayPerKey: number;
  /** Sounds of one group cut each other off: a closed hi-hat the open one. 0: none. */
  group: number;
  /** The group that cuts this one off, where it is another one. */
  cutBy?: number;
  /** How much the velocity counts, 0 … 1; none: all of it. */
  velocityTrack?: number;
  /** How loud (0 … 1) at which velocity, in order, with straight lines between; none: the square of the velocity. */
  velocityCurve?: readonly (readonly [velocity: number, share: number])[];
  /** Plays to its end, however short the key is held. */
  whole?: boolean;
  /** Takes turns with others: the `at`th of `of` notes on a key. */
  turn?: { at: number; of: number };
  /** One of several by chance: plays when the die (0 … 1) falls in here. */
  chance?: Span;
}

export interface Sample {
  sampleRate: number;
  /** 16-bit samples, or a sound file (`.sf3`: Ogg Vorbis). */
  packed: boolean;
  data(): Promise<ArrayBuffer>;
}

export interface SoundFont {
  name: string;
  copyright: string;
  presets: Preset[];
  regions(preset: Pick<Preset, 'bank' | 'program'>): Region[];
  sample(index: number): Sample;
  /** False: too large to load all of a sound before a key is played. */
  ahead?: boolean;
  /** A region with what only the file of its sample says, once that is loaded. */
  placed?(region: Region): Region;
}

// the generators of the format (SoundFont 2.04, 8.1.3) that are read
const GEN = {
  startOffset: 0,
  loopStartOffset: 2,
  loopEndOffset: 3,
  startCoarse: 4,
  filterCutoff: 8,
  filterQ: 9,
  pan: 17,
  delay: 33,
  attack: 34,
  hold: 35,
  decay: 36,
  sustain: 37,
  release: 38,
  holdPerKey: 39,
  decayPerKey: 40,
  instrument: 41,
  keyRange: 43,
  velocityRange: 44,
  loopStartCoarse: 45,
  attenuation: 48,
  loopEndCoarse: 50,
  coarseTune: 51,
  fineTune: 52,
  sample: 53,
  sampleModes: 54,
  scaleTuning: 56,
  group: 57,
  rootKey: 58,
} as const;
const DEFAULTS: Partial<Record<number, number>> = {
  [GEN.filterCutoff]: 13_500,
  [GEN.delay]: -12_000,
  [GEN.attack]: -12_000,
  [GEN.hold]: -12_000,
  [GEN.decay]: -12_000,
  [GEN.release]: -12_000,
  [GEN.scaleTuning]: 100,
  [GEN.rootKey]: -1,
};

type Generators = Map<number, number>;
const seconds = (timecents: number) => (timecents <= -12_000 ? 0 : 2 ** (Math.min(timecents, 8000) / 1200));
const ALL: Span = [0, 127];
const spanOf = (zone: Generators, gen: number): Span => {
  const v = zone.get(gen);
  return v === undefined ? ALL : [v & 0xff, (v >> 8) & 0xff];
};
const both = (a: Span, b: Span): Span => [Math.max(a[0], b[0]), Math.min(a[1], b[1])];

/** Where the chunks of the file are: only the lists are read, never the samples (they can be hundreds of megabytes). */
async function chunksOf(file: Blob): Promise<Map<string, Blob>> {
  const chunks = new Map<string, Blob>();
  const walk = async (from: number, to: number): Promise<void> => {
    for (let at = from; at + 8 <= to;) {
      const head = new DataView(await file.slice(at, at + 12).arrayBuffer());
      const id = text(head, 0, 4);
      const size = head.getUint32(4, true);
      if (id === 'LIST') {
        await walk(at + 12, Math.min(to, at + 8 + size));
      } else {
        chunks.set(id, file.slice(at + 8, at + 8 + size));
      }
      at += 8 + size + (size & 1);
    }
  };
  const head = new DataView(await file.slice(0, 12).arrayBuffer());
  if (head.byteLength < 12 || text(head, 0, 4) !== 'RIFF' || text(head, 8, 4) !== 'sfbk') {
    throw new Error('not a SoundFont');
  }
  await walk(12, file.size);
  return chunks;
}

function text(view: DataView, at: number, length: number): string {
  const bytes = new Uint8Array(view.buffer, view.byteOffset + at, Math.min(length, view.byteLength - at));
  const end = bytes.indexOf(0);
  return new TextDecoder('windows-1252').decode(end < 0 ? bytes : bytes.subarray(0, end)).trim();
}

/**
 * A SoundFont (`.sf2`, or `.sf3` with packed samples), read after the published specification 2.04: its presets, and
 * for each what plays on which keys. Samples are read from the file when they are asked for.
 * shortcut: modulators, LFOs and the modulation envelope (vibrato, a filter that moves) are left out, and so is an
 * offset at a sample's end; read them when a font sounds wrong without.
 */
export async function readSoundFont(file: Blob): Promise<SoundFont> {
  const chunks = await chunksOf(file);
  const view = async (id: string) => {
    const chunk = chunks.get(id);
    if (!chunk) {
      throw new Error(`a SoundFont without its "${id}" part`);
    }
    return new DataView(await chunk.arrayBuffer());
  };
  const [phdr, pbag, pgen, inst, ibag, igen, shdr] = (await Promise.all(
    ['phdr', 'pbag', 'pgen', 'inst', 'ibag', 'igen', 'shdr'].map(view),
  )) as [DataView, DataView, DataView, DataView, DataView, DataView, DataView];
  const smpl = chunks.get('smpl');
  if (!smpl) {
    throw new Error('a SoundFont without samples');
  }
  const info = async (id: string) => (chunks.has(id) ? text(await view(id), 0, 256) : '');

  /** The zones of a preset or an instrument; the first may hold what counts for all the others (`target` names nothing). */
  const zonesOf = (header: DataView, size: number, bagAt: number, index: number, bag: DataView, gen: DataView, target: number) => {
    const first = header.getUint16(index * size + bagAt, true);
    const last = header.getUint16((index + 1) * size + bagAt, true);
    const zones: Generators[] = [];
    for (let b = first; b < last; b++) {
      const zone: Generators = new Map();
      for (let g = bag.getUint16(b * 4, true); g < bag.getUint16((b + 1) * 4, true); g++) {
        zone.set(gen.getUint16(g * 4, true), gen.getInt16(g * 4 + 2, true));
      }
      zones.push(zone);
    }
    const common = zones[0] && !zones[0].has(target) ? zones[0] : new Map<number, number>();
    return zones.filter((z) => z.has(target)).map((z): Generators => new Map([...common, ...z]));
  };

  const regionOf = (preset: Generators, zone: Generators): Region | undefined => {
    const keys = both(spanOf(preset, GEN.keyRange), spanOf(zone, GEN.keyRange));
    const velocities = both(spanOf(preset, GEN.velocityRange), spanOf(zone, GEN.velocityRange));
    const sample = zone.get(GEN.sample)! & 0xffff;
    // the last header only ends the list
    if (keys[0] > keys[1] || velocities[0] > velocities[1] || sample >= shdr.byteLength / 46 - 1) {
      return undefined;
    }
    const own = (gen: number) => zone.get(gen) ?? DEFAULTS[gen] ?? 0;
    /** Most settings of a preset are added to those of its instrument. */
    const sum = (gen: number) => own(gen) + (preset.get(gen) ?? 0);
    const at = sample * 46 + 20;
    const [start, , loopStart, loopEnd, rate] = [0, 4, 8, 12, 16].map((o) => shdr.getUint32(at + o, true)) as [
      number,
      number,
      number,
      number,
      number,
    ];
    const packed = !!(shdr.getUint16(at + 24, true) & 0x10);
    // a packed sample counts its loop from its own beginning
    const from = packed ? 0 : start;
    const second = (frame: number, fine: number, coarse: number) =>
      Math.max(0, frame + own(fine) + own(coarse) * 32_768) / (rate || 44_100);
    const loop = { 1: 'always', 3: 'held' } as const;
    const recorded = shdr.getUint8(at + 20);
    const cutoff = sum(GEN.filterCutoff);
    return {
      keys,
      velocities,
      sample,
      root: own(GEN.rootKey) >= 0 ? own(GEN.rootKey) : recorded <= 127 ? recorded : 60,
      centsPerKey: sum(GEN.scaleTuning),
      cents: sum(GEN.coarseTune) * 100 + sum(GEN.fineTune) + shdr.getInt8(at + 21),
      loop: loopEnd > loopStart ? loop[(own(GEN.sampleModes) & 3) as 1 | 3] : undefined,
      offset: second(0, GEN.startOffset, GEN.startCoarse),
      loopStart: second(loopStart - from, GEN.loopStartOffset, GEN.loopStartCoarse),
      loopEnd: second(loopEnd - from, GEN.loopEndOffset, GEN.loopEndCoarse),
      // centibels – of which the hardware the format was made for, and every player since, takes 40 %
      gain: 10 ** (-(Math.max(0, sum(GEN.attenuation)) * 0.4) / 200),
      pan: Math.min(1, Math.max(-1, sum(GEN.pan) / 500)),
      ...(cutoff < 13_500 ? { filter: { frequency: 8.176 * 2 ** (cutoff / 1200), resonance: Math.max(0, sum(GEN.filterQ) / 10) } } : {}),
      envelope: {
        delay: seconds(sum(GEN.delay)),
        attack: seconds(sum(GEN.attack)),
        hold: seconds(sum(GEN.hold)),
        decay: seconds(sum(GEN.decay)),
        sustain: Math.min(100, Math.max(0, sum(GEN.sustain) / 10)),
        release: seconds(sum(GEN.release)),
      },
      holdPerKey: sum(GEN.holdPerKey),
      decayPerKey: sum(GEN.decayPerKey),
      group: own(GEN.group),
    };
  };

  const regionsAt = (index: number): Region[] =>
    zonesOf(phdr, 38, 24, index, pbag, pgen, GEN.instrument).flatMap((preset) =>
      zonesOf(inst, 22, 20, preset.get(GEN.instrument)! & 0xffff, ibag, igen, GEN.sample).flatMap((zone) => regionOf(preset, zone) ?? []),
    );

  // the last header only ends the list
  const presets = Array.from({ length: Math.max(0, phdr.byteLength / 38 - 1) }, (_, index) => {
    const regions = regionsAt(index);
    const range: Span = [Math.min(...regions.map((r) => r.keys[0])), Math.max(...regions.map((r) => r.keys[1]))];
    const program = phdr.getUint16(index * 38 + 20, true);
    const bank = phdr.getUint16(index * 38 + 22, true);
    return { index, empty: !regions.length, preset: { name: text(phdr, index * 38, 20), bank, program, range } };
  }).filter((p) => !p.empty);
  if (!presets.length) {
    throw new Error('a SoundFont without sounds');
  }

  return {
    name: await info('INAM'),
    copyright: await info('ICOP'),
    presets: presets.map((p) => p.preset).sort((a, b) => a.bank - b.bank || a.program - b.program),
    regions({ bank, program }) {
      const found = presets.find((p) => p.preset.bank === bank && p.preset.program === program);
      return found ? regionsAt(found.index) : [];
    },
    sample(index) {
      const at = index * 46 + 20;
      const [start, end] = [shdr.getUint32(at, true), shdr.getUint32(at + 4, true)];
      const packed = !!(shdr.getUint16(at + 24, true) & 0x10);
      const bytes = packed ? 1 : 2;
      return {
        sampleRate: shdr.getUint32(at + 16, true) || 44_100,
        packed,
        data: () => smpl.slice(start * bytes, end * bytes).arrayBuffer(),
      };
    },
  };
}
