import { AppError, unzip } from '@/plugin-api';
import type { Preset, Region, SoundFont } from './readSoundFont';
import { sampleInfo, type SampleInfo } from './sampleInfo';
import { readSfzText, resolvePath, type Opcodes, type SfzRegion } from './sfzText';

/** Banks of our own: 0 would be General MIDI, and 128 holds the drum kits, as in a SoundFont. */
const BANK = 1;
const DRUM_BANK = 128;
/** A steel drum plays melodies. */
const DRUMS = /(?<!steel[ _-]?)drum|\bkit\b|percussion|cymbal|snare|hi-?hat|\bkick/i;
/** Larger archives are not loaded ahead, only the keys that are played (bytes). */
const LARGE = 150e6;
/** Controllers nobody has moved: volume and expression full, pan in the middle. */
const CONTROLLERS: Record<string, number> = { 7: 100, 10: 64, 11: 127 };

/** A region whose sample says the rest: where it loops, and at which rate it counts. */
interface Unplaced extends Region {
  frames: { offset: number; loopStart?: number; loopEnd?: number; mode?: string; rootOfSample: boolean };
}

const SEMITONES: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** A key as a number or a name: `60`, `c4`, `f#3`, `eb2`. */
function keyOf(value?: string): number | undefined {
  const name = /^([a-g])([#b]?)(-?\d+)$/i.exec(value ?? '');
  if (name) {
    return SEMITONES[name[1]!.toLowerCase()]! + (name[2] === '#' ? 1 : name[2] ? -1 : 0) + (Number(name[3]) + 1) * 12;
  }
  return numberOf(value);
}
function numberOf(value?: string): number | undefined {
  const n = parseFloat(value ?? '');
  return Number.isFinite(n) ? n : undefined;
}

/** How loud a region is with the controllers where they are: 0 … 1; it may be for other places of them. */
function shareOf(own: Opcodes, control: Opcodes): number {
  let share = 1;
  for (const [name, value] of Object.entries(own)) {
    const [, what, cc] = /^(locc|hicc|xfin_locc|xfin_hicc|xfout_locc|xfout_hicc)(\d+)$/.exec(name) ?? [];
    if (!what) {
      continue;
    }
    const now = numberOf(control[`set_cc${cc}`]) ?? CONTROLLERS[cc!] ?? 0;
    const limit = numberOf(value) ?? 0;
    if ((what === 'locc' && now < limit) || (what === 'hicc' && now > limit)) {
      return 0;
    }
    // a fade between two places of the controller; told once, by its upper end
    const low = what.endsWith('_hicc') ? (numberOf(own[name.replace('_hicc', '_locc')]) ?? 0) : 0;
    if (what === 'xfin_hicc' && now < limit) {
      share *= Math.max(0, (now - low) / (limit - low));
    } else if (what === 'xfout_hicc' && now > low) {
      share *= Math.max(0, limit > low ? (limit - now) / (limit - low) : 0);
    }
  }
  return share;
}

/** The `amp_velcurve_N` points of a region, from silence to full; none if it has none of its own. */
function curveOf(own: Opcodes): [number, number][] | undefined {
  const points = new Map([
    [0, 0],
    [127, 1],
  ]);
  for (const [name, value] of Object.entries(own)) {
    const velocity = /^amp_velcurve_(\d+)$/.exec(name)?.[1];
    if (velocity) {
      points.set(Number(velocity), numberOf(value) ?? 1);
    }
  }
  return Object.keys(own).some((name) => name.startsWith('amp_velcurve_')) ? [...points].sort((a, b) => a[0] - b[0]) : undefined;
}

/** The region as the player takes it; undefined when a plain key press never plays it, or its sample is not there. */
function regionOf({ own, control }: SfzRegion, articulation: number | undefined, sample: number | undefined): Unplaced | undefined {
  const num = (...names: string[]) => names.map((name) => numberOf(own[name])).find((n) => n !== undefined);
  const moved = (numberOf(control.note_offset) ?? 0) + (numberOf(control.octave_offset) ?? 0) * 12;
  const key = (name: string) => keyOf(own[name] ?? own.key);
  const keys = [(key('lokey') ?? 0) + moved, (key('hikey') ?? 127) + moved] as const;
  const velocities = [num('lovel') ?? 0, num('hivel') ?? 127] as const;
  const switched = [keyOf(own.sw_last ?? own.sw_lolast), keyOf(own.sw_last ?? own.sw_hilast)] as const;
  const share = shareOf(own, control);
  if (
    sample === undefined ||
    !share ||
    keys[1] < Math.max(0, keys[0]) ||
    velocities[1] < velocities[0] ||
    !['attack', 'first'].includes(own.trigger ?? 'attack') ||
    own.sw_down !== undefined ||
    own.sw_previous !== undefined ||
    Object.keys(own).some((name) => name.startsWith('on_locc')) ||
    (num('end') ?? 0) < 0 ||
    (switched[0] !== undefined && articulation !== undefined && (articulation < switched[0] || articulation > (switched[1] ?? 127)))
  ) {
    return undefined;
  }
  const root = own.pitch_keycenter === 'sample' ? undefined : (keyOf(own.pitch_keycenter ?? own.key) ?? 60) + moved;
  const db = ['volume', 'group_volume', 'master_volume', 'global_volume'].reduce((sum, name) => sum + (num(name) ?? 0), 0);
  const sustain = Math.min(100, Math.max(0, num('ampeg_sustain') ?? 100));
  // the player has dB below the peak, and the time of a fall to silence (100 dB)
  const below = sustain ? Math.min(100, -20 * Math.log10(sustain / 100)) : 100;
  const cutoff = own.fil_type?.startsWith('lpf') === false ? undefined : num('cutoff');
  const mode = own.loop_mode ?? own.loopmode;
  const turns = num('seq_length') ?? 1;
  const [low, high] = [num('lorand') ?? 0, num('hirand') ?? 1];
  return {
    keys,
    velocities,
    sample,
    root: root ?? 60,
    centsPerKey: num('pitch_keytrack') ?? 100,
    cents: (num('tune', 'pitch') ?? 0) + (num('transpose') ?? 0) * 100,
    offset: 0,
    loopStart: 0,
    loopEnd: 0,
    gain: (10 ** (db / 20) * (num('amplitude') ?? 100) * share) / 100,
    pan: Math.min(1, Math.max(-1, (num('pan') ?? 0) / 100)),
    ...(cutoff ? { filter: { frequency: cutoff, resonance: num('resonance') ?? 0 } } : {}),
    envelope: {
      delay: num('ampeg_delay') ?? 0,
      attack: num('ampeg_attack') ?? 0,
      hold: num('ampeg_hold') ?? 0,
      decay: below ? ((num('ampeg_decay') ?? 0) * 100) / below : 0,
      sustain: below,
      release: num('ampeg_release') ?? 0,
    },
    holdPerKey: 0,
    decayPerKey: 0,
    group: num('group', 'polyphony_group') ?? 0,
    cutBy: num('off_by', 'offby') ?? 0,
    velocityTrack: Math.min(1, Math.max(0, (num('amp_veltrack') ?? 100) / 100)),
    velocityCurve: curveOf(own),
    ...(mode === 'one_shot' && { whole: true }),
    ...(turns > 1 && { turn: { at: num('seq_position') ?? 1, of: turns } }),
    ...((low > 0 || high < 1) && { chance: [low, high] as const }),
    frames: {
      offset: num('offset') ?? 0,
      loopStart: num('loop_start', 'loopstart'),
      loopEnd: num('loop_end', 'loopend'),
      mode,
      rootOfSample: root === undefined,
    },
  };
}

/** Offsets and loops in seconds, once the file of the sample has told its rate and its own loop. */
function placed(region: Unplaced, { rate, root, loop }: SampleInfo): Region {
  const { offset, loopStart, loopEnd, mode, rootOfSample } = region.frames;
  const start = loopStart ?? loop?.start ?? 0;
  const end = loopEnd ?? loop?.end ?? 0;
  const wanted = mode ?? (loop ? 'loop_continuous' : 'no_loop');
  const kind = { loop_continuous: 'always', loop_sustain: 'held' } as const;
  return {
    ...region,
    root: rootOfSample ? (root ?? region.root) : region.root,
    offset: offset / rate,
    loop: end > start ? kind[wanted as keyof typeof kind] : undefined,
    loopStart: start / rate,
    // the last frame is played too
    loopEnd: (end + 1) / rate,
  };
}

const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '');

/** Instruments in the SFZ format, as they are handed around: a ZIP with one or more `.sfz` texts and their samples. */
export const readSfz = async (archive: Blob): Promise<SoundFont> => readSfzFiles(await unzip(archive), archive.size);

/**
 * The instruments among these files: each `.sfz` text is a sound. Samples are read when they are asked for.
 * shortcut: what a key press plays with nothing else moved – no sounds on release, no other articulations by key switch, no
 * controllers, filters that move or fades between velocities; read them when a sound is poor without.
 */
export async function readSfzFiles(files: ReadonlyMap<string, () => Promise<Blob>>, size: number): Promise<SoundFont> {
  // written on systems that do not tell A from a
  const paths = new Map([...files.keys()].map((path) => [resolvePath('', path).toLowerCase(), path]));
  const texts = [...paths.keys()].filter((path) => path.endsWith('.sfz') && !/(^|\/)(__macosx\/|\._)/.test(path)).sort();
  const read = async (path: string) => {
    const file = files.get(paths.get(path.toLowerCase()) ?? '');
    return file && (await file()).text();
  };

  const samples: string[] = [];
  const indexes = new Map<string, number>();
  const sampleAt = (path: string): number | undefined => {
    const found = paths.get(path.toLowerCase());
    if (found && !indexes.has(found)) {
      indexes.set(found, samples.push(found) - 1);
    }
    return found === undefined ? undefined : indexes.get(found);
  };

  const included = new Set<string>();
  const sounds: { path: string; preset: Preset; regions: Unplaced[] }[] = [];
  let named = false;
  for (const [program, path] of texts.entries()) {
    const written = await readSfzText(paths.get(path)!.replaceAll('\\', '/'), read, included);
    named ||= written.length > 0;
    const switches = written.map(({ own }) => keyOf(own.sw_default)).find((k) => k !== undefined);
    const lowest = Math.min(...written.map(({ own }) => keyOf(own.sw_last ?? own.sw_lolast) ?? Infinity));
    const articulation = switches ?? (Number.isFinite(lowest) ? lowest : undefined);
    const folder = path.slice(0, path.lastIndexOf('/') + 1);
    const regions = written.flatMap((region) => {
      const { sample } = region.own;
      const index = sample ? sampleAt(resolvePath(folder, `${region.control.default_path ?? ''}${sample}`)) : undefined;
      return regionOf(region, articulation, index) ?? [];
    });
    if (regions.length) {
      const range = [
        Math.max(0, Math.min(...regions.map((r) => r.keys[0]))),
        Math.min(127, Math.max(...regions.map((r) => r.keys[1]))),
      ] as const;
      const original = paths.get(path)!;
      sounds.push({ path, regions, preset: { name: nameOf(original), bank: DRUMS.test(original) ? DRUM_BANK : BANK, program, range } });
    }
  }
  const own = sounds.filter(({ path }) => !included.has(path));
  if (!own.length) {
    throw named ? new AppError('soundfonts.noSamples', 'The samples of the SFZ file are missing') : new Error('no SFZ instrument');
  }

  const infos = new Map<number, SampleInfo>();
  return {
    name: '',
    copyright: '',
    ahead: size <= LARGE,
    presets: own.map((s) => s.preset),
    regions: ({ bank, program }) => own.find(({ preset }) => preset.bank === bank && preset.program === program)?.regions ?? [],
    sample: (index) => ({
      sampleRate: 0,
      packed: true,
      async data() {
        const data = await (await files.get(samples[index]!)!()).arrayBuffer();
        infos.set(index, sampleInfo(data));
        return data;
      },
    }),
    placed: (region) => placed(region as Unplaced, infos.get(region.sample) ?? { rate: 44_100 }),
  };
}
