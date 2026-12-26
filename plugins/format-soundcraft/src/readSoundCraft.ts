import { AppError, GM_DRUMS, unzip, type Project, type ServiceMap } from '@/plugin-api';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type InstrumentTrack = Extract<Project['tracks'][number], { kind: 'instrument' }>;
type NoteClip = InstrumentTrack['clips'][number];

/** Any part of the file: it comes from outside, so nothing in it is taken for granted. */
type Json = Record<string, unknown>;
const object = (value: unknown): Json => (value && typeof value === 'object' ? (value as Json) : {});
const list = (value: unknown): Json[] => (Array.isArray(value) ? value.map(object) : []);
const num = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);
const text = (value: unknown) => (typeof value === 'string' ? value : '');
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The newest `format_version` this reader knows. */
const NEWEST = 3;
const DRUM_CHANNEL = 9;
const SYNTH_LEAD = 81;
const decibels = (value: unknown) => clamp(num(value, 0), -60, 12);

/** SoundCraft places clips and markers in samples; it counts 960 ticks to a quarter note, as we do. */
function tickOfSample(tempoMap: Project['tempoMap'], sampleRate: number): (sample: unknown) => number {
  return (sample) => {
    let left = Math.max(0, num(sample, 0)) / sampleRate;
    for (const [i, { tick, bpm }] of tempoMap.entries()) {
      const perSecond = (bpm / 60) * 960;
      const next = tempoMap[i + 1];
      const lasts = next ? (next.tick - tick) / perSecond : Infinity;
      if (left < lasts) {
        return Math.round(tick + left * perSecond);
      }
      left -= lasts;
    }
    return 0;
  };
}

/** Events by tick, the first of them at the start of the song. */
const byTick = (events: unknown) =>
  list(events)
    .map((event) => ({ event, tick: Math.max(0, Math.round(num(event.tick, 0))) }))
    .sort((a, b) => a.tick - b.tick)
    .map((e, i) => (i ? e : { ...e, tick: 0 }));

function meterMapOf(meters: unknown): Project['meterMap'] {
  let bar = 0;
  let from = 0;
  let barTicks = 960 * 4;
  const map = byTick(meters).map(({ event, tick }) => {
    const numerator = clamp(Math.round(num(event.numerator, 4)), 1, 64);
    const denominator = clamp(Math.round(num(event.denominator, 4)), 1, 64);
    bar += Math.round((tick - from) / barTicks);
    from = tick;
    barTicks = (960 * 4 * numerator) / denominator;
    return { bar, numerator, denominator };
  });
  return map.length ? map : [{ bar: 0, numerator: 4, denominator: 4 }];
}

const NATURAL: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** `F# minor`, `Bb major` → a key; a name we cannot read is left out. */
function keyOf(tick: number, name: string): Project['keyMap'] {
  const [, letter, sign, mode] = /^([A-G])([#♯b♭]?)\s*(major|minor)$/i.exec(name.trim()) ?? [];
  if (!letter || !mode) {
    return [];
  }
  const shift = !sign ? 0 : '#♯'.includes(sign) ? 1 : 11;
  return [{ tick, tonic: (NATURAL[letter.toUpperCase()]! + shift) % 12, mode: mode.toLowerCase() as 'major' | 'minor' }];
}

/** The notes and controllers of a clip, or undefined for a recording or a video. */
function sequenceOf(clip: Json): Json | undefined {
  const midi = object(clip.content).Midi;
  return midi ? object(object(midi).sequence) : undefined;
}

/** The sound of a track: a drum kit, the program its notes ask for, or the sound nearest to its instrument. */
function soundOf(track: Json, sequences: Json[]): InstrumentTrack['instrument'] {
  const plugin = text(object(track.instrument).plugin);
  const notes = sequences.flatMap((s) => list(s.notes));
  if (plugin === 'drum_synth' || (!plugin && notes.every((n) => n.channel === DRUM_CHANNEL))) {
    return { instrumentId: GM_DRUMS };
  }
  const program = sequences.flatMap((s) => list(s.ctrls)).find((c) => c.kind === 'Program');
  return { gmProgram: program ? clamp(Math.round(num(program.value, 0)), 0, 127) : plugin === 'subtractive_synth' ? SYNTH_LEAD : 0 };
}

/** A clip of ours: notes before its start are hidden there too, what sounds past its end is cut. */
function clipOf(clip: Json, sequence: Json, toTick: (sample: unknown) => number): NoteClip {
  const startTick = toTick(clip.start);
  const lengthTicks = Math.max(1, toTick(num(clip.start, 0) + num(clip.length, 0)) - startTick);
  const name = text(clip.name);
  return {
    id: crypto.randomUUID(),
    ...(name ? { name } : {}),
    startTick,
    lengthTicks,
    notes: list(sequence.notes)
      .map((n) => ({
        tick: Math.round(num(n.start, -1)),
        durationTicks: Math.round(num(n.length, 0)),
        pitch: Math.round(num(n.pitch, -1)),
        velocity: clamp(Math.round(num(n.velocity, 100)), 1, 127),
      }))
      .filter((n) => n.tick >= 0 && n.tick < lengthTicks && n.pitch >= 0 && n.pitch <= 127)
      .map((n) => ({ ...n, durationTicks: clamp(n.durationTicks, 1, lengthTicks - n.tick) }))
      .sort((a, b) => a.tick - b.tick || a.pitch - b.pitch),
  };
}

/** The session: the JSON as it is (`.scraft`), or the first one at the top of a ZIP with its audio (`.scraftz`). */
async function jsonOf(data: ArrayBuffer): Promise<string> {
  const [p, k] = new Uint8Array(data);
  if (p !== 0x50 || k !== 0x4b) {
    return new TextDecoder().decode(data);
  }
  const entries = await unzip(new Blob([data]));
  const name = [...entries.keys()].find((n) => /^[^/\\]+\.scraft$/i.test(n));
  if (!name) {
    throw new Error('no .scraft session in the ZIP');
  }
  return (await entries.get(name)!()).text();
}

/**
 * A SoundCraft session (`.scraft`, `.scraftz`) → a Tonwerk `Project`, with a reader of our own after the published
 * format (craft-scraft-format, MIT OR Apache-2.0): instrument and MIDI tracks with the clips of the playlist in use,
 * tempo, meter, key, markers, volume, pan, mute, solo and the master fader.
 * shortcut: recordings, automation, effects, sends, folders and VCAs are not read, and sounds become the nearest ones –
 * read recordings once a format plugin can hand audio to the studio.
 */
export async function readSoundCraft(data: ArrayBuffer, build: Build, source: { importer: string; fileName?: string }): Promise<Project> {
  const session = object(JSON.parse(await jsonOf(data)));
  if (typeof session.format_version !== 'number' || !Array.isArray(session.tracks)) {
    throw new Error('not a SoundCraft session');
  }
  if (session.format_version > NEWEST) {
    throw new AppError('format-soundcraft.newer', 'The session needs a newer reader', { version: session.format_version });
  }

  const project = build.newProject(text(session.name) || source.fileName?.replace(/\.[^.]+$/, '') || 'Song');
  project.meta.source = { importer: source.importer, fileName: source.fileName };
  const tempo = object(session.tempo);
  const tempos = byTick(tempo.tempos).map(({ event, tick }) => ({ tick, bpm: clamp(num(event.bpm, 120), 5, 999) }));
  project.tempoMap = tempos.length ? tempos : [{ tick: 0, bpm: 120 }];
  project.meterMap = meterMapOf(tempo.meters);
  const toTick = tickOfSample(project.tempoMap, Math.max(1, num(session.sample_rate, 48_000)));
  project.keyMap = (Array.isArray(session.key_signatures) ? session.key_signatures : []).flatMap((key) =>
    Array.isArray(key) ? keyOf(toTick(key[0]), text(key[1])) : [],
  );
  project.markers = list(session.markers)
    .filter((m) => m.kind !== 'None')
    .map((m) => ({ id: crypto.randomUUID(), tick: toTick(m.start), name: text(m.name) }))
    .sort((a, b) => a.tick - b.tick);

  for (const track of list(session.tracks)) {
    const mixer = object(track.mixer);
    if (track.kind === 'Master') {
      project.masterDb = decibels(mixer.volume_db);
    }
    const clips = list(list(track.playlists)[num(track.active_playlist, 0)]?.clips).flatMap((clip) => {
      const sequence = clip.muted ? undefined : sequenceOf(clip);
      return sequence && list(sequence.notes).length ? [{ clip, sequence }] : [];
    });
    if (!clips.length) {
      continue;
    }
    const name = text(track.name);
    const made = build.newTrack('instrument', name, project.tracks.length) as InstrumentTrack;
    // mono: one pan; stereo: one for each side, whose middle is where the track sits
    const pans = Array.isArray(mixer.pan) ? mixer.pan.map((p) => num(p, 0)) : [];
    project.tracks.push({
      ...made,
      name: name || made.name,
      mute: !!mixer.mute || !!track.inactive,
      solo: !!mixer.solo,
      volumeDb: decibels(mixer.volume_db),
      pan: clamp(pans.reduce((sum, p) => sum + p, 0) / (pans.length || 1), -1, 1),
      instrument: soundOf(
        track,
        clips.map((c) => c.sequence),
      ),
      clips: clips.map((c) => clipOf(c.clip, c.sequence, toTick)).sort((a, b) => a.startTick - b.startTick),
    });
  }
  if (!project.tracks.length) {
    throw new AppError('format-soundcraft.noNotes', 'The session holds no notes, only recordings or nothing');
  }
  return project;
}
