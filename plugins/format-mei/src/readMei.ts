import { DYNAMICS, GM_DRUMS, joinHands, PPQ, type Lyric, type Note, type Project, type ServiceMap } from '@/plugin-api';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type InstrumentTrack = Extract<Project['tracks'][number], { kind: 'instrument' }>;

const STEPS: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const ALTERS: Record<string, number> = { s: 1, f: -1, n: 0, ss: 2, x: 2, ff: -2, xs: 3, sx: 3, ts: 3, tf: -3, nf: -1, ns: 1 };
const ID = 'xml:id';

const kids = (el: Element, name: string) => [...el.children].filter((c) => c.localName === name);
const all = (el: Element, name: string) => [...el.getElementsByTagName('*')].filter((c) => c.localName === name);
const num = (value: string | null | undefined): number | undefined =>
  value !== null && value !== undefined && value.trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : undefined;
const words = (el: Element | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
/** "#n1" – what a pointer names. */
const target = (el: Element, name: string) => el.getAttribute(name)?.replace(/^#/, '');

interface Staff {
  name: string;
  program?: number;
  drums: boolean;
  /** Semitones from written to sounding. */
  transpose: number;
  notes: Note[];
  lyrics: Lyric[];
  /** The braced group it is in. */
  brace?: Element;
}

/** "2s" two sharps, "1f" one flat, "0" none; `undefined` for keys written out otherwise. */
function fifthsOf(sig: string | null | undefined): number | undefined {
  const m = /^(\d+)([sf]?)$/.exec(sig ?? '');
  return m ? Number(m[1]) * (m[2] === 'f' ? -1 : 1) : undefined;
}

/** A note's accidental in sound: gestural before written, as attribute or as child. */
function alterOf(note: Element): number {
  const accid = kids(note, 'accid')[0];
  const sign =
    note.getAttribute('accid.ges') ?? accid?.getAttribute('accid.ges') ?? note.getAttribute('accid') ?? accid?.getAttribute('accid') ?? 'n';
  return ALTERS[sign] ?? 0;
}

/** Length in ticks of a note, chord or rest; notes in a chord take the chord's. */
function lengthOf(el: Element, from?: Element): number {
  const dur = el.getAttribute('dur') ?? from?.getAttribute('dur') ?? '4';
  const holder = el.hasAttribute('dur') || !from ? el : from;
  const value = dur === 'long' ? 1 / 4 : dur === 'breve' ? 1 / 2 : Number(dur);
  if (!(value > 0)) {
    throw new Error(`a note value Tonwerk does not know: "${dur}"`);
  }
  const dots = num(holder.getAttribute('dots')) ?? kids(holder, 'dot').length;
  return ((PPQ * 4) / value) * (2 - 1 / 2 ** dots);
}

/**
 * An MEI file (Music Encoding Initiative, common Western notation) → a Tonwerk `Project`, with a reader of our own: the
 * first score. Every staff is a track with its name and MIDI instrument (a percussion clef: drums), two in a brace the hands of one; notes, chords,
 * rests and tuplets of all layers, ties, words with their syllables, chord symbols, tempo; meter and key with their
 * changes.
 * shortcut: repeats and all endings play once; grace notes and tablature are left out, and a note without an
 * accidental of its own sounds natural, as MEI asks for (`accid.ges`).
 */
export function readMei(text: string, build: Build, source: { importer: string; fileName?: string }): Project {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  const root = doc.documentElement;
  if (doc.getElementsByTagName('parsererror').length || root?.localName !== 'mei') {
    throw new Error('not an MEI file');
  }
  const score = all(root, 'score')[0];
  if (!score) {
    throw new Error('an MEI file without a score');
  }
  const title = all(root, 'title').map(words).find(Boolean);
  const project = build.newProject(title || source.fileName?.replace(/\.[^.]+$/, '') || 'Song');
  const composer = all(root, 'composer')[0] ?? all(root, 'persName').find((p) => /^(composer|cmp)$/.test(p.getAttribute('role') ?? ''));
  project.artist = words(composer) || undefined;
  project.meta.source = { importer: source.importer, fileName: source.fileName };
  project.tempoMap = [];
  project.meterMap = [];
  project.keyMap = [];

  const staves = new Map<string, Staff>();
  const staffOf = (n: string): Staff => {
    const known = staves.get(n);
    if (known) {
      return known;
    }
    const made: Staff = { name: '', drums: false, transpose: 0, notes: [], lyrics: [] };
    staves.set(n, made);
    return made;
  };
  const chords: { tick: number; chord: string }[] = [];
  /** What sounds under an id: when it starts and its notes, for ties, chord symbols and tempo marks. */
  const byId = new Map<string, { tick: number; notes: Note[] }>();
  const ties: [from: string, to: string][] = [];
  const loud: { staff: Staff; tick: number; velocity: number }[] = [];
  /** Notes tied by attribute, still open: by staff and pitch. */
  const open = new Map<string, Note>();
  const joined = new Set<Note>();
  let meter: [number, number] = [4, 4];
  let bar = 0;
  let at = 0;

  function signatures(el: Element): void {
    const meterEl = kids(el, 'meterSig')[0];
    const count = num(el.getAttribute('meter.count') ?? meterEl?.getAttribute('count'));
    const unit = num(el.getAttribute('meter.unit') ?? meterEl?.getAttribute('unit'));
    const sym = el.getAttribute('meter.sym') ?? meterEl?.getAttribute('sym');
    const next: [number, number] | undefined =
      count && unit ? [count, unit] : sym === 'common' ? [4, 4] : sym === 'cut' ? [2, 2] : undefined;
    if (next) {
      meter = next;
    }
    const keyEl = kids(el, 'keySig')[0];
    const fifths = fifthsOf(el.getAttribute('keysig') ?? el.getAttribute('key.sig') ?? keyEl?.getAttribute('sig'));
    // drums and transposing parts may be written in a key of their own: the first staff to name one decides
    if (fifths !== undefined && !project.keyMap.some((k) => k.tick === at)) {
      const minor = (el.getAttribute('key.mode') ?? keyEl?.getAttribute('mode')) === 'minor';
      const major = (((fifths * 7) % 12) + 12) % 12;
      project.keyMap.push({ tick: at, tonic: minor ? (major + 9) % 12 : major, mode: minor ? 'minor' : 'major' });
    }
  }

  function definitions(el: Element): void {
    signatures(el);
    for (const def of el.localName === 'staffDef' ? [el] : all(el, 'staffDef')) {
      signatures(def);
      const staff = staffOf(def.getAttribute('n') ?? '1');
      const group = def.parentElement;
      const braced =
        group?.localName === 'staffGrp' && (group.getAttribute('symbol') ?? kids(group, 'grpSym')[0]?.getAttribute('symbol')) === 'brace';
      staff.brace ??= braced ? group : undefined;
      const label = (e: Element) => words(kids(e, 'label')[0]) || (e.getAttribute('label') ?? '');
      staff.name ||= label(def) || (braced ? label(group) : '');
      const instrument = all(def, 'instrDef')[0];
      staff.program = num(instrument?.getAttribute('midi.instrnum')) ?? staff.program;
      const clef = def.getAttribute('clef.shape') ?? kids(def, 'clef')[0]?.getAttribute('shape');
      staff.drums ||= clef === 'perc' || num(instrument?.getAttribute('midi.channel')) === 9;
      staff.transpose = num(def.getAttribute('trans.semi')) ?? staff.transpose;
    }
  }

  function layer(el: Element, staff: Staff, key: string): void {
    let pos = at;
    const sound = (event: Element, notes: Element[], factor: number) => {
      const ticks = lengthOf(event, notes[0]) * factor;
      const start = Math.round(pos);
      const end = Math.round(pos + ticks);
      const made = notes.map((n) => {
        const own = num(n.getAttribute('pnum'));
        const step = STEPS[n.getAttribute('pname') ?? ''];
        const octave = num(n.getAttribute('oct.ges') ?? n.getAttribute('oct'));
        if (own === undefined && (step === undefined || octave === undefined)) {
          throw new Error('a note without a pitch');
        }
        const pitch = own ?? (octave! + 1) * 12 + step! + alterOf(n) + staff.transpose;
        const tie = n.getAttribute('tie') ?? event.getAttribute('tie') ?? '';
        const place = `${key}:${pitch}`;
        const held = /[mt]/.test(tie) ? open.get(place) : undefined;
        const note: Note = held ?? { tick: start, durationTicks: 0, pitch, velocity: 80 };
        note.durationTicks = end - note.tick;
        if (!held) {
          staff.notes.push(note);
        }
        if (/[im]/.test(tie)) {
          open.set(place, note);
        } else {
          open.delete(place);
        }
        const id = n.getAttribute(ID);
        if (id) {
          byId.set(id, { tick: start, notes: [note] });
        }
        return note;
      });
      const id = event.getAttribute(ID);
      if (id) {
        byId.set(id, { tick: start, notes: made });
      }
      // the first syllable of each verse; one outside a verse is of the first
      const syllables = new Map<number, Element>();
      for (const e of [event, ...notes.filter((n) => n !== event)]) {
        const own = kids(e, 'verse').flatMap((v, i) => kids(v, 'syl').map((s) => [num(v.getAttribute('n')) ?? i + 1, s] as const));
        for (const [verse, syl] of [...own, ...kids(e, 'syl').map((s) => [1, s] as const)]) {
          if (!syllables.has(verse)) {
            syllables.set(verse, syl);
          }
        }
      }
      const plain = event.getAttribute('syl');
      if (plain && !syllables.size) {
        staff.lyrics.push({ tick: start, text: `${plain} ` });
      }
      for (const [verse, syl] of syllables) {
        const goesOn = /^[im]$/.test(syl.getAttribute('wordpos') ?? '') || syl.getAttribute('con') === 'd';
        if (words(syl)) {
          staff.lyrics.push({ tick: start, text: words(syl) + (goesOn ? '' : ' '), ...(verse > 1 && { verse }) });
        }
      }
      pos += ticks;
    };
    const walk = (parent: Element, factor: number): void => {
      for (const child of parent.children) {
        if (child.hasAttribute('grace')) {
          continue;
        }
        switch (child.localName) {
          case 'note':
            sound(child, [child], factor);
            break;
          case 'chord':
            sound(child, kids(child, 'note'), factor);
            break;
          case 'rest':
          case 'space':
            pos += lengthOf(child) * factor;
            break;
          case 'mRest':
          case 'mSpace':
            pos += (meter[0] * PPQ * 4) / meter[1];
            break;
          case 'tuplet':
            walk(child, (factor * (num(child.getAttribute('numbase')) ?? 2)) / (num(child.getAttribute('num')) ?? 3));
            break;
          case 'beam':
          case 'bTrem':
          case 'fTrem':
          case 'app':
          case 'choice':
          case 'corr':
          case 'reg':
          case 'supplied':
          case 'unclear':
          case 'add':
          case 'ligature':
            // of readings side by side (`app`, `choice`) the first counts
            if (child.localName === 'app' || child.localName === 'choice') {
              const first = child.children[0];
              if (first) {
                walk(first, factor);
              }
            } else {
              walk(child, factor);
            }
            break;
        }
      }
    };
    walk(el, 1);
  }

  function measure(el: Element): void {
    const before = project.meterMap.at(-1);
    if (!before || before.numerator !== meter[0] || before.denominator !== meter[1]) {
      project.meterMap.push({ bar, numerator: meter[0], denominator: meter[1] });
    }
    for (const staff of kids(el, 'staff')) {
      const n = staff.getAttribute('n') ?? '1';
      kids(staff, 'layer').forEach((l, i) => layer(l, staffOf(n), `${n}.${i}`));
    }
    /** When a mark stands: at the event it points to, else at its beat. */
    const when = (mark: Element) =>
      byId.get(target(mark, 'startid') ?? '')?.tick ??
      Math.round(at + (((num(mark.getAttribute('tstamp')) ?? 1) - 1) * PPQ * 4) / meter[1]);
    for (const tie of kids(el, 'tie')) {
      const [from, to] = [target(tie, 'startid'), target(tie, 'endid')];
      if (from && to) {
        ties.push([from, to]);
      }
    }
    for (const harm of kids(el, 'harm')) {
      const chord = words(harm)
        .replace(/\u266f/g, '#')
        .replace(/\u266d/g, 'b');
      if (chord) {
        chords.push({ tick: when(harm), chord });
      }
    }
    for (const mark of kids(el, 'dynam')) {
      const velocity = DYNAMICS.find((d) => d.name === words(mark))?.velocity;
      if (velocity) {
        loud.push({ staff: staffOf(mark.getAttribute('staff') ?? '1'), tick: when(mark), velocity });
      }
    }
    for (const tempo of kids(el, 'tempo')) {
      const mm = num(tempo.getAttribute('mm'));
      const unit = num(tempo.getAttribute('mm.unit')) ?? 4;
      const dots = num(tempo.getAttribute('mm.dots')) ?? 0;
      const bpm = num(tempo.getAttribute('midi.bpm')) ?? (mm === undefined ? undefined : mm * (4 / unit) * (2 - 1 / 2 ** dots));
      if (bpm) {
        const tick = when(tempo);
        project.tempoMap = [...project.tempoMap.filter((t) => t.tick !== tick), { tick, bpm: Math.round(bpm * 100) / 100 }];
      }
    }
    bar++;
    at += (meter[0] * PPQ * 4) / meter[1];
  }

  const section = (parent: Element): void => {
    for (const child of parent.children) {
      if (child.localName === 'scoreDef' || child.localName === 'staffDef') {
        definitions(child);
      } else if (child.localName === 'measure') {
        measure(child);
      } else if (child.localName === 'section' || child.localName === 'ending') {
        section(child);
      }
    }
  };
  section(score);

  // as loud as the last mark before says
  for (const { staff, tick, velocity } of loud.sort((a, b) => a.tick - b.tick)) {
    staff.notes.filter((n) => n.tick >= tick).forEach((n) => (n.velocity = velocity));
  }

  // ties by id, in order: the second note only lengthens the first
  for (const [from, to] of ties) {
    const [a, b] = [byId.get(from), byId.get(to)];
    for (const next of b?.notes ?? []) {
      const first = a?.notes.find((n) => n.pitch === next.pitch);
      if (first && first !== next && !joined.has(next)) {
        first.durationTicks = next.tick + next.durationTicks - first.tick;
        joined.add(next);
        b!.notes = b!.notes.map((n) => (n === next ? first : n));
      }
    }
  }

  project.tempoMap.sort((a, b) => a.tick - b.tick);
  if (project.tempoMap[0]?.tick !== 0) {
    project.tempoMap.unshift({ tick: 0, bpm: num(score.querySelector('scoreDef')?.getAttribute('midi.bpm')) ?? 120 });
  }
  if (!project.meterMap.length) {
    project.meterMap = [{ bar: 0, numerator: 4, denominator: 4 }];
  }
  if (project.keyMap[0]?.tick !== 0) {
    project.keyMap.unshift({ tick: 0, tonic: 0, mode: 'major' });
  }
  if (chords.length) {
    project.chords = chords.filter((c, i) => chords.findIndex((o) => o.tick === c.tick) === i).sort((a, b) => a.tick - b.tick);
  }
  const played = [...staves.values()].map((s) => ({ ...s, notes: s.notes.filter((n) => !joined.has(n)) }));
  project.tracks = joinHands(played, (s) => s.brace).map((staff, index) => {
    const track = build.newTrack('instrument', staff.name, index) as InstrumentTrack;
    return {
      ...track,
      name: staff.name || `Staff ${index + 1}`,
      instrument: staff.drums ? { instrumentId: GM_DRUMS } : { gmProgram: staff.program ?? 0 },
      clips: [
        {
          id: crypto.randomUUID(),
          startTick: 0,
          lengthTicks: at,
          notes: [...staff.notes].sort((a, b) => a.tick - b.tick || a.pitch - b.pitch),
        },
      ],
      ...(staff.lyrics.length ? { lyrics: staff.lyrics } : {}),
    } satisfies InstrumentTrack;
  });
  return project;
}
