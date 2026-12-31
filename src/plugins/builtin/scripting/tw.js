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

  const tw = {
    song: info,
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
