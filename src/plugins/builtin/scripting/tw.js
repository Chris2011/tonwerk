/**
 * What a script sees as `tw`. This file is not part of the app: its text runs in the sandbox, in front of the script, so
 * it imports nothing. A script changes nothing itself: each call notes a step (a command and what it needs), and the app
 * takes the steps when the script is through. A step's result is not known here; `{ $step: n }` stands for it.
 */
export function createTw({ song, pitches, sounds }, first, last) {
  const PPQ = 960;
  const steps = [];
  const output = [];
  let play = false;

  /** The line of the script that an error, or the call being made, comes from. */
  const lineOf = (stack) =>
    [...String(stack).matchAll(/:(\d+):\d+\)?$/gm)].map((m) => Number(m[1]) - first + 1).find((n) => n >= 1 && n <= last);
  function run(command, params = {}) {
    steps.push({ command, params, line: lineOf(new Error('here').stack) });
    return { $step: steps.length - 1 };
  }

  function pitch(of) {
    const found = typeof of === 'number' ? of : pitches[String(of).toLowerCase()];
    if (!(found >= 0 && found <= 127)) {
      throw new Error(`"${of}" is no note. Notes are c, f#, bb, c' (higher), c, (lower), 60, or a drum such as kick.`);
    }
    return Math.round(found);
  }
  /** As the app keeps it, from the start of a clip. */
  function toNote({ start, length = 1, note, velocity = 100, ...rest }, from) {
    if (!(start >= 0 && length > 0)) {
      throw new Error('A note needs a start (in beats, from 0) and a length above 0.');
    }
    return {
      ...rest,
      tick: Math.max(0, Math.round(start * PPQ) - from),
      durationTicks: Math.max(1, Math.round(length * PPQ)),
      pitch: pitch(note),
      velocity: Math.min(127, Math.max(1, Math.round(velocity))),
    };
  }
  /** As a script sees it: in beats from the start of the song. */
  const toScript = ({ tick, durationTicks, pitch: note, velocity, ...rest }, from) => ({
    ...rest,
    start: (tick + from) / PPQ,
    length: durationTicks / PPQ,
    note,
    velocity,
  });

  class Track {
    #id;
    #clips;
    constructor({ id, name, kind, clips }) {
      this.#id = id;
      this.#clips = clips;
      this.name = name;
      this.kind = kind;
    }
    get notes() {
      return this.#clips.flatMap((clip) => clip.notes.map((n) => toScript(n, clip.startTick))).sort((a, b) => a.start - b.start);
    }
    /** One note or several; `note` may be a list, for a chord. */
    add(...given) {
      const notes = given.flat().flatMap((n) => [n.note].flat().map((note) => toNote({ ...n, note }, 0)));
      if (!notes.length) {
        return this;
      }
      const start = Math.min(...notes.map((n) => n.tick));
      const clip = { startTick: start, notes: notes.map((n) => ({ ...n, tick: n.tick - start })) };
      clip.id = run('noteClip.add', { trackId: this.#id, ...clip });
      this.#clips.push(clip);
      return this;
    }
    /** Each note through `how`: what it returns takes its place, nothing (or false) takes the note away. */
    change(how) {
      for (const clip of this.#clips) {
        const notes = clip.notes.flatMap((n) => {
          const changed = how(toScript(n, clip.startTick));
          return changed ? [toNote(changed, clip.startTick)] : [];
        });
        if (JSON.stringify(notes) !== JSON.stringify(clip.notes)) {
          clip.notes = notes;
          run('noteClip.setNotes', { id: clip.id, notes });
        }
      }
      return this;
    }
    /** `volumeDb`, `pan`, `mute`, `solo`, `name` … */
    set(what) {
      run('track.set', { ...what, id: this.#id });
      this.name = what.name ?? this.name;
      return this;
    }
  }

  const tracks = song.tracks.map((t) => new Track(t));
  const info = { title: song.title, tempo: song.tempo, beatsPerBar: song.beatsPerBar, bars: song.bars };
  const show = (what) => (typeof what === 'string' ? what : (JSON.stringify(what) ?? String(what)));
  function print(...what) {
    if (output.length < 200) {
      output.push(what.map(show).join(' ').slice(0, 1000));
    }
  }

  /** Semitones above the key note, and the names of the notes as keys with sharps and with flats write them. */
  const MODES = { '': [0, 2, 4, 5, 7, 9, 11], m: [0, 2, 3, 5, 7, 8, 10] };
  const SHARP = 'C C# D D# E F F# G G# A A# B'.split(' ');
  const FLAT = 'C Db D Eb E F Gb G Ab A Bb B'.split(' ');
  function readKey(key) {
    const [, letter, mode] = /^([a-g][#b]?)(m?)$/i.exec(String(key)) ?? [];
    if (!letter) {
      throw new Error(`"${key}" is no key. Keys are C, F#, Bb, and in minor Am, F#m.`);
    }
    const tonic = pitches[letter.toLowerCase()] % 12;
    const major = mode ? (tonic + 3) % 12 : tonic;
    return { tonic, minor: !!mode, above: MODES[mode.toLowerCase()], names: [7, 2, 9, 4, 11, 6].includes(major) ? SHARP : FLAT };
  }
  /** The tones of a chord from the one named first, that between the middle C and the B above. */
  const stacked = ([root, ...others]) => [60 + root, ...others.map((tone) => 60 + root + ((tone - root + 12) % 12)).sort((a, b) => a - b)];
  /** The chord on a step of a key, 1 to 7. */
  function chordOf(key, step) {
    const { tonic, above, names } = readKey(key);
    if (!Number.isInteger(step) || step < 1 || step > 7) {
      throw new Error('A key has the steps 1 to 7.');
    }
    const [root, third, fifth] = [0, 2, 4].map((up) => (tonic + above[(step - 1 + up) % 7]) % 12);
    const minor = (third - root + 12) % 12 === 3;
    const small = (fifth - root + 12) % 12 === 6;
    return { name: names[root] + (small ? 'dim' : minor ? 'm' : ''), notes: stacked([root, third, fifth]) };
  }

  const tw = {
    song: info,
    pick: (list) => list[Math.floor(Math.random() * list.length)],
    /** Every note of a key, from the lowest to the highest there is. */
    scale(key) {
      const { tonic, above } = readKey(key);
      return Array.from({ length: 128 }, (_, note) => note).filter((note) => above.includes((note - tonic + 12) % 12));
    },
    chordOf,
    /** The chords of the song in its first bars; without any, four that go well in the key, a bar each. */
    chords(key, bars) {
      const end = bars * info.beatsPerBar;
      const there = song.chords
        .filter((c) => c.start < end)
        .map(({ start, length, name, tones }) => ({
          start,
          length: Math.min(length ?? Infinity, end - start),
          name,
          notes: stacked(tones),
        }));
      return there.length
        ? there
        : Array.from({ length: bars }, (_, bar) => ({
            start: bar * info.beatsPerBar,
            length: info.beatsPerBar,
            ...chordOf(key, [1, 5, 6, 4][bar % 4]),
          }));
    },
    /** Into the row of chords, in place of those there. */
    writeChords(chords) {
      const tick = (beat) => Math.round(beat * PPQ);
      run('chord.write', {
        chords: chords.map((c) => ({ tick: tick(c.start), chord: c.name })),
        startTick: Math.min(...chords.map((c) => tick(c.start))),
        endTick: Math.max(...chords.map((c) => tick(c.start + c.length))),
      });
    },
    tracks,
    track(name) {
      const found = tracks.find((t) => t.name.toLowerCase() === String(name).toLowerCase());
      if (!found) {
        throw new Error(`There is no track "${name}". There are: ${tracks.map((t) => t.name).join(', ') || 'none yet'}.`);
      }
      return found;
    },
    addTrack(name, sound = 'piano') {
      const instrument = typeof sound === 'number' ? { gmProgram: sound - 1 } : sounds[sound];
      if (!instrument || instrument.gmProgram < 0 || instrument.gmProgram > 127) {
        throw new Error(`There is no sound "${sound}". There are: ${Object.keys(sounds).join(', ')}, or a number from 1 to 128.`);
      }
      const id = run('track.addLike', { track: { kind: 'instrument', name: String(name ?? sound), instrument } });
      const track = new Track({ id, name: String(name ?? sound), kind: 'instrument', clips: [] });
      tracks.push(track);
      return track;
    },
    pattern(text, { bar = 1, bars } = {}) {
      run('live-coding.add', {
        text: String(text),
        startTick: Math.round((bar - 1) * info.beatsPerBar * PPQ),
        ...(bars && { bars }),
      });
      // patterns bring a tempo of their own into an empty song
      if (!/^\s*tempo\s*:/im.test(text)) {
        run('project.setTempo', { bpm: info.tempo });
      }
    },
    tempo(bpm) {
      run('project.setTempo', { bpm });
      info.tempo = bpm;
    },
    key(name) {
      const { tonic, minor } = readKey(name);
      run('project.setKey', { tonic, mode: minor ? 'minor' : 'major' });
    },
    play() {
      play = true;
    },
    print,
    run,
  };
  return {
    tw,
    print,
    done: () => ({ steps, output, play }),
    failed: (error) => ({ output, error: String(error?.message ?? error), line: lineOf(error?.stack) }),
  };
}
