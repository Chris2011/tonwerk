import type { model } from '@coderline/alphatab';
import { DYNAMICS } from '@/plugin-api';

/** Letters by semitone, spelled with sharps and with flats: [letter, alter]. */
const SHARP: [string, number][] = [
  ['C', 0],
  ['C', 1],
  ['D', 0],
  ['D', 1],
  ['E', 0],
  ['F', 0],
  ['F', 1],
  ['G', 0],
  ['G', 1],
  ['A', 0],
  ['A', 1],
  ['B', 0],
];
const FLAT: [string, number][] = [
  ['C', 0],
  ['D', -1],
  ['D', 0],
  ['E', -1],
  ['E', 0],
  ['F', 0],
  ['G', -1],
  ['G', 0],
  ['A', -1],
  ['A', 0],
  ['B', -1],
  ['B', 0],
];
const MAJOR = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const MINOR = ['Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#'];
const SHARPS = 'FCGDAEB';
/** Unit lengths of a file, in ticks: a quarter, an eighth or a sixteenth – every note value down to a 64th is a whole multiple of a quarter of that. */
const UNITS = [960, 480, 240] as const;
const WHOLE = 3840;
const QUARTER = 960;
const BARS_A_LINE = 4;
/** alphaTab's `KeySignatureType.Minor` and `Clef.F4`. */
const MINOR_TYPE = 1;
const F4 = 3;

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a || 1);
/** Ticks as a length after a note: "", "2", "/2", "3/2". */
function lengthIn(unit: number, ticks: number): string {
  const d = unit / gcd(ticks, unit);
  const n = ticks / gcd(ticks, unit);
  return d === 1 ? (n === 1 ? '' : String(n)) : `${n === 1 ? '' : n}/${d}`;
}

const keyAlters = (fifths: number) => {
  const alter: Record<string, number> = {};
  for (let i = 0; i < Math.min(7, Math.abs(fifths)); i++) {
    alter[fifths > 0 ? SHARPS[i]! : SHARPS[6 - i]!] = fifths > 0 ? 1 : -1;
  }
  return alter;
};

/** A pitch as ABC writes it: an accidental where key and bar do not give it, the letter, the octave marks. */
function pitchOf(midi: number, flats: boolean, key: Record<string, number>, bar: Record<string, number>): string {
  const [letter, alter] = (flats ? FLAT : SHARP)[midi % 12]!;
  const octave = Math.floor(midi / 12) - 1;
  const place = `${letter}${octave}`;
  const sounding = bar[place] ?? key[letter] ?? 0;
  const accidental = sounding === alter ? '' : alter === 1 ? '^' : alter === -1 ? '_' : '=';
  bar[place] = alter;
  const name = octave >= 5 ? letter.toLowerCase() + "'".repeat(octave - 5) : letter + ','.repeat(Math.max(0, 4 - octave));
  return accidental + name;
}

const keyName = (fifths: number, minor: boolean) => (minor ? `${MINOR[fifths + 7]}m` : MAJOR[fifths + 7]) ?? 'C';

/**
 * An alphaTab score (as `projectToScore` builds it) as ABC notation 2.1, with a writer of our own: the header (title,
 * composer, meter, unit, tempo, key), a voice per track with its MIDI program (drums on channel 10), bars of notes,
 * rests, chords, ties, slurs, staccato, tuplets, dynamics, chord symbols and lyrics (`w:`); meter, tempo and key changes inline.
 * The second voice of a tab is an overlay (`&`); a piano on two staves is two voices in a brace (`%%score {1 2}`).
 */
export function writeAbc(score: model.Score): string {
  const masters = score.masterBars;
  const first = masters[0];
  const firstKey = score.tracks[0]?.staves[0]?.bars[0];
  /** A beat as long as it looks: one of a triplet as the note it is written as. */
  const looks = (beat: model.Beat) =>
    beat.hasTuplet ? (beat.playbackDuration * beat.tupletNumerator) / beat.tupletDenominator : beat.playbackDuration;
  const lengths = score.tracks.flatMap((t) =>
    t.staves.flatMap((s) => s.bars.flatMap((bar) => bar.voices.flatMap((v) => (v.isEmpty ? [] : v.beats)).map(looks))),
  );
  // the longest in which no note is a fraction
  const unit = UNITS.find((u) => lengths.every((ticks) => ticks % u === 0)) ?? UNITS[2];
  const length = (ticks: number) => lengthIn(unit, ticks);
  const out = [
    'X:1',
    `T:${score.title}`,
    ...(score.artist ? [`C:${score.artist}`] : []),
    `M:${first?.timeSignatureNumerator ?? 4}/${first?.timeSignatureDenominator ?? 4}`,
    `L:1/${WHOLE / unit}`,
    `Q:1/4=${Math.round(first?.tempoAutomations[0]?.value ?? score.tempo)}`,
  ];
  const voices = score.tracks.flatMap((track) => track.staves.map((staff) => ({ track, staff })));
  const several = voices.length > 1;
  if (score.tracks.some((track) => track.staves.length > 1)) {
    const numbers = score.tracks.map((track) => voices.flatMap((v, i) => (v.track === track ? [i + 1] : [])).join(' '));
    out.push(`%%score ${numbers.map((n) => (n.includes(' ') ? `{${n}}` : n)).join(' ')}`);
  }
  voices.forEach(({ track, staff }, i) => {
    if (several) {
      const name = staff.index ? '' : ` name="${track.name.replace(/"/g, "'")}"`;
      const bass = track.staves.length > 1 && (staff.bars[0]?.clef as number) === F4;
      out.push(`V:${i + 1}${name}${staff.isPercussion ? ' clef=perc' : bass ? ' clef=bass' : ''}`);
    }
  });
  out.push(`K:${keyName(firstKey?.keySignature ?? 0, (firstKey?.keySignatureType as number) === MINOR_TYPE)}`);

  voices.forEach(({ track, staff }, i) => {
    if (several) {
      out.push(`V:${i + 1}`);
    }
    out.push(staff.isPercussion ? '%%MIDI channel 10' : `%%MIDI program ${track.playbackInfo.program}`);
    let line = '';
    const verses = Math.max(0, ...staff.bars.flatMap((bar) => bar.voices[0]?.beats.map((beat) => beat.lyrics?.length ?? 0) ?? []));
    /** The words of the line, verse by verse. */
    let words: string[][] = Array.from({ length: verses }, () => []);
    const inWord: boolean[] = [];
    let slur = false;
    staff.bars.forEach((bar, b) => {
      const master = masters[b]!;
      const before = masters[b - 1];
      const fifths = bar.keySignature;
      const key = keyAlters(staff.isPercussion ? 0 : fifths);
      const accidentals: Record<string, number> = {};
      if (
        before &&
        (before.timeSignatureNumerator !== master.timeSignatureNumerator ||
          before.timeSignatureDenominator !== master.timeSignatureDenominator)
      ) {
        line += `[M:${master.timeSignatureNumerator}/${master.timeSignatureDenominator}]`;
      }
      if (b > 0 && staff.bars[b - 1]!.keySignature !== fifths && !staff.isPercussion) {
        line += `[K:${keyName(fifths, (bar.keySignatureType as number) === MINOR_TYPE)}]`;
      }
      for (const tempo of master.tempoAutomations.filter((_, t) => b > 0 || t > 0)) {
        line += `[Q:1/4=${Math.round(tempo.value)}]`;
      }
      const beats = bar.voices[0]?.beats ?? [];
      const second = bar.voices[1];
      if (!beats.length) {
        line += `z${length(master.calculateDuration())}`;
      }
      for (const beat of [...beats, ...(second && !second.isEmpty ? second.beats : [])]) {
        if (beat.voice === second && !beat.index) {
          // a second voice of this bar, with accidentals of its own
          line += '& ';
          Object.keys(accidentals).forEach((place) => delete accidentals[place]);
        }
        const together = beat.tupletGroup?.beats;
        if (together?.[0] === beat) {
          line += `(${beat.tupletNumerator}:${beat.tupletDenominator}:${together.length}`;
        }
        if (beat.chordId) {
          line += `"${staff.chords?.get(beat.chordId)?.name ?? beat.chordId}"`;
        }
        const len = length(looks(beat));
        // a space after each quarter: notes without one share a beam
        const space = (beat.absolutePlaybackStart - master.start + beat.playbackDuration) % QUARTER ? '' : ' ';
        if (!beat.notes.length) {
          line += `${slur ? ')' : ''}z${len}${space}`;
          slur = false;
          continue;
        }
        const notes = beat.notes.map((n) =>
          pitchOf(staff.isPercussion ? n.percussionArticulation : n.realValue, fifths < 0, key, accidentals),
        );
        const tie = (at: number) => (beat.notes[at]!.isTieOrigin ? '-' : '');
        line += beat.showDynamics ? `!${DYNAMICS[beat.dynamics]!.name}!` : '';
        const bound = beat.isLegatoOrigin;
        line += bound && !slur ? '(' : '';
        line += beat.notes.some((n) => n.isStaccato) ? '.' : '';
        // the length comes before the tie
        line +=
          (notes.length > 1 ? `[${notes.map((n, at) => n + tie(at)).join('')}]${len}` : notes[0] + len + tie(0)) +
          (slur && !bound ? ')' : '') +
          space;
        slur = bound;
        // a word for each sung note; a held note (tied from before) takes none
        if (beat.voice !== second && !beat.notes.every((n) => n.isTieDestination)) {
          words.forEach((own, v) => {
            const lyric = beat.lyrics?.[v];
            if (lyric) {
              const ends = /\s$/.test(lyric);
              own.push(lyric.trim().replace(/-/g, '\\-').replace(/ /g, '~') + (ends ? '' : '-'));
              inWord[v] = !ends;
            } else {
              own.push(inWord[v] ? '_' : '*');
            }
          });
        }
      }
      const last = b === staff.bars.length - 1;
      line += last ? '|]' : '|';
      if (last || (b + 1) % BARS_A_LINE === 0) {
        out.push(line);
        // a verse without words here still needs its line when one below has some
        // and so does a line without any: else its notes would take the words of the next
        const until = Math.max(1, words.map((own) => own.some((w) => w !== '*' && w !== '_')).lastIndexOf(true) + 1);
        out.push(...words.slice(0, until).map((own) => `w:${own.join(' ').replace(/- /g, '-')}`));
        line = '';
        words = words.map(() => []);
      } else {
        line += ' ';
      }
    });
  });
  return `${out.join('\n')}\n`;
}
