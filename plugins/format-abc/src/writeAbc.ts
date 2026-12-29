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
/** The unit length of the file: a sixteenth, 240 ticks – every note value down to a 64th is a whole multiple of a quarter of it. */
const UNIT = 240;
const BARS_A_LINE = 4;
/** alphaTab's `KeySignatureType.Minor`. */
const MINOR_TYPE = 1;

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a || 1);
/** Ticks as a length after a note: "", "2", "/2", "3/2". */
function length(ticks: number): string {
  const d = UNIT / gcd(ticks, UNIT);
  const n = ticks / gcd(ticks, UNIT);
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
 * rests, chords, ties, tuplets, dynamics, chord symbols and lyrics (`w:`); meter, tempo and key changes inline.
 * shortcut: one voice per track – projectToScore writes no more.
 */
export function writeAbc(score: model.Score): string {
  const masters = score.masterBars;
  const first = masters[0];
  const firstKey = score.tracks[0]?.staves[0]?.bars[0];
  const out = [
    'X:1',
    `T:${score.title}`,
    ...(score.artist ? [`C:${score.artist}`] : []),
    `M:${first?.timeSignatureNumerator ?? 4}/${first?.timeSignatureDenominator ?? 4}`,
    'L:1/16',
    `Q:1/4=${Math.round(first?.tempoAutomations[0]?.value ?? score.tempo)}`,
  ];
  const several = score.tracks.length > 1;
  score.tracks.forEach((track, i) => {
    if (several) {
      out.push(`V:${i + 1} name="${track.name.replace(/"/g, "'")}"${track.staves[0]!.isPercussion ? ' clef=perc' : ''}`);
    }
  });
  out.push(`K:${keyName(firstKey?.keySignature ?? 0, (firstKey?.keySignatureType as number) === MINOR_TYPE)}`);

  score.tracks.forEach((track, i) => {
    const staff = track.staves[0]!;
    if (several) {
      out.push(`V:${i + 1}`);
    }
    out.push(staff.isPercussion ? '%%MIDI channel 10' : `%%MIDI program ${track.playbackInfo.program}`);
    let line = '';
    let words: string[] = [];
    let inWord = false;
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
      if (!beats.length) {
        line += `z${length(master.calculateDuration())}`;
      }
      for (const beat of beats) {
        const together = beat.tupletGroup?.beats;
        if (together?.[0] === beat) {
          line += `(${beat.tupletNumerator}:${beat.tupletDenominator}:${together.length}`;
        }
        if (beat.chordId) {
          line += `"${staff.chords?.get(beat.chordId)?.name ?? beat.chordId}"`;
        }
        const [notesIn, time] = beat.hasTuplet ? [beat.tupletNumerator, beat.tupletDenominator] : [1, 1];
        const len = length((beat.playbackDuration * notesIn) / time);
        if (!beat.notes.length) {
          line += `z${len}`;
          continue;
        }
        const notes = beat.notes.map(
          (n) =>
            pitchOf(staff.isPercussion ? n.percussionArticulation : n.realValue, fifths < 0, key, accidentals) + (n.isTieOrigin ? '-' : ''),
        );
        line += beat.showDynamics ? `!${DYNAMICS[beat.dynamics]!.name}!` : '';
        line += notes.length > 1 ? `[${notes.join('')}]${len}` : notes[0] + len;
        // a word for each sung note; a held note (tied from before) takes none
        if (!beat.notes.every((n) => n.isTieDestination)) {
          const lyric = beat.lyrics?.[0];
          if (lyric) {
            const ends = /\s$/.test(lyric);
            words.push(lyric.trim().replace(/-/g, '\\-').replace(/ /g, '~') + (ends ? '' : '-'));
            inWord = !ends;
          } else {
            words.push(inWord ? '_' : '*');
          }
        }
      }
      const last = b === staff.bars.length - 1;
      line += last ? '|]' : '|';
      if (last || (b + 1) % BARS_A_LINE === 0) {
        out.push(line);
        if (words.some((w) => w !== '*' && w !== '_')) {
          out.push(`w:${words.join(' ').replace(/- /g, '-')}`);
        }
        line = '';
        words = [];
      } else {
        line += ' ';
      }
    });
  });
  return `${out.join('\n')}\n`;
}
