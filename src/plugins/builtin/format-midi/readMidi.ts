import { GM_DRUMS, PPQ, type Project, type ServiceMap } from '@/plugin-api';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type InstrumentTrack = Extract<Project['tracks'][number], { kind: 'instrument' }>;
type Note = InstrumentTrack['clips'][number]['notes'][number];
type Lyric = NonNullable<InstrumentTrack['lyrics']>[number];

/** General MIDI plays drums on channel 10 (9 when counting from 0). */
const DRUM_CHANNEL = 9;
const pitchClass = (n: number) => ((n % 12) + 12) % 12;

/** One part of the song: the notes of one channel in one MIDI track, and of its others with the same instrument. */
interface Part {
  name: string;
  channel: number;
  program: number;
  notes: Note[];
}

interface Timed<T> {
  tick: number;
  value: T;
}

/** Reads big-endian numbers and variable-length quantities from the file. */
class Reader {
  private view: DataView;
  constructor(
    data: ArrayBuffer,
    public pos = 0,
  ) {
    this.view = new DataView(data);
  }
  get size() {
    return this.view.byteLength;
  }
  byte() {
    if (this.pos >= this.size) {
      throw new Error('unexpected end of file');
    }
    return this.view.getUint8(this.pos++);
  }
  uint(bytes: number) {
    let value = 0;
    for (let i = 0; i < bytes; i++) {
      value = value * 256 + this.byte();
    }
    return value;
  }
  /** UTF-8 as programs write it today, Latin-1 where it is none. */
  text(length: number) {
    const bytes = Uint8Array.from({ length }, () => this.byte());
    try {
      return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch {
      return String.fromCharCode(...bytes);
    }
  }
  /** Delta times and lengths: 7 bits per byte, the top bit says "more follows". */
  vlq() {
    let value = 0;
    for (let i = 0; i < 4; i++) {
      const b = this.byte();
      value = value * 128 + (b & 0x7f);
      if (!(b & 0x80)) {
        return value;
      }
    }
    throw new Error('variable-length number too long');
  }
}

/**
 * Reads a Standard MIDI File (type 0 or 1) into a `Project`: one instrument track per channel of each MIDI track that
 * plays notes (channel 10 as drums; channels of one track with the same instrument are one part), plus tempo, meter and key changes. Ticks are scaled to our 960 per quarter.
 * Throws on anything that is no MIDI file. shortcut: ignores controllers (volume, pan, sustain), pitch bend and
 * program changes after the first note – enough to play along; read them when the mixer needs them.
 */
export function readMidi(data: ArrayBuffer, build: Build, source: { importer: string; fileName?: string }): Project {
  const r = new Reader(data);
  if (r.text(4) !== 'MThd') {
    throw new Error('not a MIDI file');
  }
  const headerEnd = r.uint(4) + r.pos;
  const format = r.uint(2);
  const trackCount = r.uint(2);
  const division = r.uint(2);
  if (format > 1) {
    throw new Error(`MIDI type ${format} is not supported`);
  }
  if (division & 0x8000) {
    throw new Error('MIDI files timed in SMPTE frames are not supported');
  }
  r.pos = headerEnd;
  const scale = (tick: number) => Math.round((tick * PPQ) / division);

  const tempos: Timed<number>[] = [];
  const meters: Timed<[number, number]>[] = [];
  const keys: Timed<[number, number]>[] = [];
  const parts: Part[] = [];
  /** Text (0x01) and lyric (0x05) events: the words of a karaoke file. */
  const texts: (Timed<string> & { lyric: boolean })[] = [];
  let title = '';
  let end = 0;

  for (let t = 0; t < trackCount && r.pos < r.size; t++) {
    const id = r.text(4);
    const length = r.uint(4);
    const trackEnd = r.pos + length;
    if (id !== 'MTrk') {
      r.pos = trackEnd; // unknown chunks are skipped, as the standard asks
      continue;
    }
    let tick = 0;
    let status = 0;
    let trackName = '';
    const programs = new Map<number, number>();
    const channels = new Map<number, Part>();
    const open = new Map<number, Timed<number>[]>(); // channel * 128 + pitch → started notes (velocity)
    const finish = (channel: number, pitch: number, at: number) => {
      const started = open.get(channel * 128 + pitch)?.shift();
      if (!started) {
        return;
      }
      let part = channels.get(channel);
      if (!part) {
        part = { name: '', channel, program: programs.get(channel) ?? 0, notes: [] };
        channels.set(channel, part);
      }
      part.notes.push({
        tick: scale(started.tick),
        durationTicks: Math.max(1, scale(at) - scale(started.tick)),
        pitch,
        velocity: started.value,
      });
    };

    while (r.pos < trackEnd) {
      tick += r.vlq();
      let byte = r.byte();
      if (byte < 0x80) {
        r.pos--; // running status: the last status byte again
        byte = status;
      }
      if (byte === 0xff) {
        const type = r.byte();
        const len = r.vlq();
        const at = r.pos;
        // The meta events we use: track name, tempo (µs per quarter), meter (denominator as a power of 2), key.
        const META: Record<number, () => void> = {
          0x01: () => texts.push({ tick, value: r.text(len), lyric: false }),
          0x03: () => (trackName = r.text(len).trim()),
          0x05: () => texts.push({ tick, value: r.text(len), lyric: true }),
          0x51: () => tempos.push({ tick, value: 60_000_000 / r.uint(3) }),
          0x58: () => meters.push({ tick, value: [r.byte(), 2 ** r.byte()] }),
          0x59: () => keys.push({ tick, value: [(r.byte() << 24) >> 24, r.byte()] }), // sharps (signed), minor
        };
        META[type]?.();
        r.pos = at + len;
      } else if (byte === 0xf0 || byte === 0xf7) {
        r.pos += r.vlq(); // system exclusive
      } else if (byte >= 0x80 && byte < 0xf0) {
        status = byte;
        const kind = byte & 0xf0;
        const channel = byte & 0x0f;
        const a = r.byte();
        const b = kind === 0xc0 || kind === 0xd0 ? 0 : r.byte();
        if (kind === 0x90 && b > 0) {
          const key = channel * 128 + a;
          open.set(key, [...(open.get(key) ?? []), { tick, value: b }]);
        } else if (kind === 0x80 || kind === 0x90) {
          finish(channel, a, tick);
        } else if (kind === 0xc0 && !channels.has(channel)) {
          programs.set(channel, a);
        }
      } else {
        throw new Error(`unknown MIDI event 0x${byte.toString(16)}`);
      }
    }
    // Notes still sounding when the track ends stop there.
    for (const [key, started] of open) {
      started.forEach(() => finish(Math.floor(key / 128), key % 128, tick));
    }
    end = Math.max(end, scale(tick));
    if (t === 0 && format === 1 && !channels.size) {
      title = trackName;
    } // type 1: the first track holds the song's name
    // type 1: a part may bend single notes on a channel of their own
    const own: Part[] = [];
    for (const part of [...channels.values()].sort((x, y) => x.channel - y.channel)) {
      const same = own.find((p) => p.program === part.program && p.channel !== DRUM_CHANNEL && part.channel !== DRUM_CHANNEL);
      if (format === 1 && same && programs.has(part.channel) && programs.has(same.channel)) {
        same.notes.push(...part.notes);
      } else {
        own.push(part);
      }
    }
    for (const part of own) {
      part.name = trackName;
      part.notes.sort((x, y) => x.tick - y.tick || x.pitch - y.pitch);
      parts.push(part);
    }
  }

  const project = build.newProject(title || source.fileName?.replace(/\.[^.]+$/, '') || 'Song');
  project.meta.source = { importer: source.importer, fileName: source.fileName };
  project.tempoMap = changes(tempos, 120).map(({ tick, value }) => ({ tick: scale(tick), bpm: Math.round(value * 100) / 100 }));
  project.meterMap = barsOf(changes(meters, [4, 4] as [number, number]).map(({ tick, value }) => ({ tick: scale(tick), value }))).map(
    ({ bar, value: [numerator, denominator] }) => ({ bar, numerator, denominator }),
  );
  project.keyMap = changes(keys, [0, 0] as [number, number]).map(({ tick, value: [sharps, minor] }) => {
    const majorTonic = pitchClass(sharps * 7);
    return { tick: scale(tick), tonic: minor ? pitchClass(majorTonic + 9) : majorTonic, mode: minor ? 'minor' : 'major' };
  });
  project.tracks = parts.map((part, index) => {
    const track = build.newTrack('instrument', part.name || `Channel ${part.channel + 1}`, index) as InstrumentTrack;
    return {
      ...track,
      instrument: part.channel === DRUM_CHANNEL ? { instrumentId: GM_DRUMS } : { gmProgram: part.program },
      clips: [{ id: crypto.randomUUID(), startTick: 0, lengthTicks: end, notes: part.notes }],
    } satisfies InstrumentTrack;
  });
  const words = lyricsOf(texts);
  title ||= words.title;
  if (words.lyrics.length) {
    const lyrics = words.lyrics.map((l) => ({ ...l, tick: scale(l.tick) }));
    // the words belong to the part that starts a note on most of their syllables: the melody
    const sung = (track: InstrumentTrack) => {
      const starts = new Set(track.clips.flatMap((c) => c.notes.map((n) => n.tick)));
      return lyrics.filter((l) => starts.has(l.tick)).length;
    };
    const tracks = project.tracks as InstrumentTrack[];
    const melody = tracks.reduce<InstrumentTrack | undefined>((best, t) => (!best || sung(t) > sung(best) ? t : best), undefined);
    if (melody) {
      melody.lyrics = lyrics;
    } else {
      project.tracks.push({ ...(build.newTrack('instrument', 'Lyrics') as InstrumentTrack), lyrics });
    }
  }
  if (title) {
    project.title = title;
  }
  return project;
}

/**
 * The words of a karaoke file. Lyric events (0x05) where there are some; else the text events of a `.kar` file – its
 * headers start with "@" (`@T` title, then artist), a "/" or "\" before a syllable starts a new line.
 */
function lyricsOf(texts: (Timed<string> & { lyric: boolean })[]): { title: string; lyrics: Lyric[] } {
  const kar = texts.some((t) => !t.lyric && t.value.startsWith('@'));
  const title =
    texts
      .find((t) => !t.lyric && t.value.startsWith('@T'))
      ?.value.slice(2)
      .trim() ?? '';
  const lyricEvents = texts.filter((t) => t.lyric);
  const sung = lyricEvents.length ? lyricEvents : kar ? texts.filter((t) => !t.value.startsWith('@')) : [];
  const lyrics: Lyric[] = [];
  let line = true;
  for (const { tick, value } of [...sung].sort((a, b) => a.tick - b.tick)) {
    const breakBefore = /^[/\\]/.test(value);
    const breakAfter = /[\r\n]$/.test(value);
    const text = value.replace(/^[/\\]+/, '').replace(/[\r\n]+/g, '');
    if (text) {
      lyrics.push({ tick, text, ...(line || breakBefore ? { line: true } : {}) });
      line = false;
    }
    line ||= breakAfter;
  }
  return { title, lyrics };
}

/** Sorted changes, one per tick (the last one wins), starting at tick 0 with the standard's default. */
function changes<T>(events: Timed<T>[], fallback: T): Timed<T>[] {
  const byTick = new Map<number, T>([[0, fallback]]);
  for (const e of [...events].sort((a, b) => a.tick - b.tick)) {
    byTick.set(e.tick, e.value);
  }
  const sorted = [...byTick].map(([tick, value]) => ({ tick, value }));
  return sorted.filter((e, i) => i === 0 || JSON.stringify(e.value) !== JSON.stringify(sorted[i - 1]!.value));
}

/** Meter changes by tick → by bar: count the bars of the meter before each change. */
function barsOf(meters: Timed<[number, number]>[]): { bar: number; value: [number, number] }[] {
  let bar = 0;
  return meters.map((m, i) => {
    const previous = meters[i - 1];
    if (previous) {
      const [n, d] = previous.value;
      bar += Math.round((m.tick - previous.tick) / ((n * PPQ * 4) / d));
    }
    return { bar, value: m.value };
  });
}
