import type { model } from '@coderline/alphatab';
import { DYNAMICS } from '@/plugin-api';
import { CHORDS, DRUM_NAMES, INSTRUMENTS } from './names';

const SHARP = ['c', 'cis', 'd', 'dis', 'e', 'f', 'fis', 'g', 'gis', 'a', 'ais', 'b'];
const FLAT = ['c', 'des', 'd', 'es', 'e', 'f', 'ges', 'g', 'as', 'a', 'bes', 'b'];
const MAJOR = ['ces', 'ges', 'des', 'as', 'es', 'bes', 'f', 'c', 'g', 'd', 'a', 'e', 'b', 'fis', 'cis'];
const MINOR = ['as', 'es', 'bes', 'f', 'c', 'g', 'd', 'a', 'e', 'b', 'fis', 'cis', 'gis', 'dis', 'ais'];
const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** alphaTab's numbers: `KeySignatureType.Minor`, `Clef.F4`, `Ottavia._8vb`. */
const MINOR_TYPE = 1;
const F4 = 3;
const OCTAVE_BELOW = 3;
const WHOLE = 3840;

const quote = (text: string) => `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a || 1);
/** Any length as a part of a whole note: "1*3/4". */
const part = (ticks: number) => {
  const g = gcd(ticks, WHOLE);
  return ticks === WHOLE ? '1' : `1*${ticks / g}/${WHOLE / g}`;
};
/** A MIDI pitch by its name and octave marks: c is C3, c' C4. */
const pitchOf = (midi: number, flats: boolean) => {
  const up = Math.floor(midi / 12) - 4;
  return (flats ? FLAT : SHARP)[midi % 12]! + (up > 0 ? "'" : ',').repeat(Math.abs(up));
};
const keyOf = (bar: model.Bar) => {
  const minor = (bar.keySignatureType as number) === MINOR_TYPE;
  return `\\key ${(minor ? MINOR : MAJOR)[bar.keySignature + 7] ?? 'c'} ${minor ? '\\minor' : '\\major'}`;
};

/** A chord symbol in `\chordmode`: Am7/E is a:m7/e. Kinds LilyPond has no word for lose what they add. */
function chordOf(name: string, length: string): string {
  const m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(name);
  if (!m) {
    return `s${length}`;
  }
  const note = (letter: string, sign = '') =>
    (sign === 'b' ? FLAT : SHARP)[(LETTERS[letter]! + (sign === '#' ? 1 : sign === 'b' ? -1 : 0) + 12) % 12]!;
  const kind = CHORDS.find(([symbol]) => symbol === m[3])?.[1] ?? (/^m(?!aj)/.test(m[3]!) ? 'm' : '');
  return `${note(m[1]!, m[2])}${length}${kind && `:${kind}`}${m[4] ? `/${note(m[4], m[5])}` : ''}`;
}

/**
 * An alphaTab score (as `projectToScore` builds it) as LilyPond 2.24 source, with a writer of our own: a staff per track
 * with its name and MIDI instrument, tabs as `TabStaff` with their tuning, drums in `\drummode`; notes in absolute
 * octaves, chords, rests, ties, tuplets, dynamics, words (`\lyricsto`), chord names; key, meter and tempo with their changes. It makes a
 * page and a MIDI file.
 * The second voice of a tab is a `TabVoice` of its own; the hands of a piano are the staves of a `PianoStaff`.
 * shortcut: a capo is written as the pitch the
 * strings then have; of the techniques only slides, harmonics and dead notes are; a drum LilyPond has no name for is
 * written as a cowbell.
 */
export function writeLilyPond(score: model.Score): string {
  const out = [
    '\\version "2.24.0"',
    '',
    '\\header {',
    `  title = ${quote(score.title)}`,
    ...(score.artist ? [`  composer = ${quote(score.artist)}`] : []),
    '  tagline = ##f',
    '}',
    '',
    '\\score {',
    '  <<',
  ];
  const masters = score.masterBars;
  const lastBar = masters.at(-1);
  const end = lastBar ? lastBar.start + lastBar.calculateDuration() : 0;
  const symbols = score.tracks
    .flatMap((track) => {
      return track.staves.flatMap((staff) =>
        staff.bars.flatMap((bar) =>
          (bar.voices[0]?.beats ?? []).flatMap((beat) =>
            beat.chordId ? [{ tick: beat.absolutePlaybackStart, name: staff.chords?.get(beat.chordId)?.name ?? beat.chordId }] : [],
          ),
        ),
      );
    })
    .sort((a, b) => a.tick - b.tick)
    .filter((c, i, list) => c.tick !== list[i - 1]?.tick);
  if (symbols.length) {
    const lead = symbols[0]!.tick;
    const line = symbols.map((c, i) => chordOf(c.name, part((symbols[i + 1]?.tick ?? end) - c.tick)));
    out.push(`    \\new ChordNames \\chordmode { ${lead ? `s${part(lead)} ` : ''}${line.join(' ')} }`);
  }

  const staves = score.tracks.flatMap((track) => track.staves.map((staff) => ({ track, staff })));
  staves.forEach(({ track, staff }, t) => {
    const hands = track.staves.length > 1;
    const drums = staff.isPercussion;
    // alphaTab gives drum staves strings too; a capo shortens them all
    const strings = staff.isStringed && !drums ? staff.stringTuning.tunings.map((s) => s + staff.capo) : [];
    const settings = hands ? [] : [`instrumentName = ${quote(track.name)}`];
    if (hands && !staff.index) {
      out.push(`    \\new PianoStaff \\with { instrumentName = ${quote(track.name)} } <<`);
    }
    if (!drums) {
      settings.push(`midiInstrument = ${quote(INSTRUMENTS[track.playbackInfo.program] ?? INSTRUMENTS[0]!)}`);
    }
    if (strings.length) {
      settings.push(
        `stringTunings = \\stringTuning <${[...strings]
          .reverse()
          .map((s) => pitchOf(s, false))
          .join(' ')}>`,
      );
    }
    const two = staff.bars.some((bar) => bar.voices[1] && !bar.voices[1].isEmpty);
    out.push(`    \\new ${drums ? 'DrumStaff' : strings.length ? 'TabStaff' : 'Staff'} \\with { ${settings.join(' ')} } <<`);
    out.push(`      \\new ${drums ? 'DrumVoice' : strings.length ? 'TabVoice' : 'Voice'} = "part${t + 1}" ${drums ? '\\drummode ' : ''}{`);
    /** A beat with its length and signs. */
    const written = (beat: model.Beat, bar: model.Bar): string => {
      const length = `${beat.duration}${'.'.repeat(beat.dots)}`;
      const together = beat.tupletGroup?.beats;
      const close = together?.at(-1) === beat ? ' }' : '';
      const open = together?.[0] === beat ? `\\tuplet ${beat.tupletNumerator}/${beat.tupletDenominator} { ` : '';
      if (!beat.notes.length) {
        return `${open}r${length}${close}`;
      }
      const single = beat.notes.length === 1;
      const notes = beat.notes.map((note) => {
        const name = drums
          ? (DRUM_NAMES.get(note.percussionArticulation) ?? 'cb')
          : pitchOf(strings.length ? strings[strings.length - note.string]! + note.fret : note.realValue, bar.keySignature < 0);
        const signs =
          (strings.length ? `\\${strings.length - note.string + 1}` : '') +
          ((note.harmonicType as number) !== 0 ? '\\harmonic' : '') +
          ((note.slideOutType as number) !== 0 ? '\\glissando' : '') +
          (note.isTieOrigin ? '~' : '');
        return `${note.isDead && strings.length ? '\\deadNote ' : ''}${name}${single ? length : ''}${signs}`;
      });
      const loud = beat.showDynamics ? `\\${DYNAMICS[beat.dynamics]!.name}` : '';
      return open + (single ? notes[0]! : `<${notes.join(' ')}>${length}`) + loud + close;
    };
    const verses = Math.max(0, ...staff.bars.flatMap((bar) => bar.voices[0]?.beats.map((beat) => beat.lyrics?.length ?? 0) ?? []));
    const words: string[][] = Array.from({ length: verses }, () => []);
    staff.bars.forEach((bar, b) => {
      const master = masters[b]!;
      const before = masters[b - 1];
      const barBefore = staff.bars[b - 1];
      const line: string[] = [];
      if (b === 0 && strings.length) {
        line.push('\\tabFullNotation', ...(two ? ['\\voiceOne'] : []));
      } else if (b === 0 && !drums) {
        const clef = (bar.clef as number) === F4 ? 'bass' : 'treble';
        line.push(`\\clef ${(bar.clefOttava as number) === OCTAVE_BELOW ? `"${clef}_8"` : clef}`);
      }
      if (!drums && (!barBefore || barBefore.keySignature !== bar.keySignature || barBefore.keySignatureType !== bar.keySignatureType)) {
        line.push(keyOf(bar));
      }
      if (
        !before ||
        before.timeSignatureNumerator !== master.timeSignatureNumerator ||
        before.timeSignatureDenominator !== master.timeSignatureDenominator
      ) {
        line.push(`\\time ${master.timeSignatureNumerator}/${master.timeSignatureDenominator}`);
      }
      const tempos = t === 0 ? [...master.tempoAutomations].sort((x, y) => x.ratioPosition - y.ratioPosition) : [];
      const tempoUpTo = (ratio: number) => {
        while (tempos.length && tempos[0]!.ratioPosition <= ratio + 1e-9) {
          line.push(`\\tempo 4 = ${Math.round(tempos.shift()!.value)}`);
        }
      };
      const beats = bar.voices[0]?.beats ?? [];
      tempoUpTo(0);
      if (!beats.length) {
        line.push(`R${part(master.calculateDuration())}`);
      }
      for (const beat of beats) {
        tempoUpTo((beat.absolutePlaybackStart - master.start) / master.calculateDuration());
        line.push(written(beat, bar));
        // a held note takes no word
        if (beat.notes.length && !beat.notes.every((n) => n.isTieDestination)) {
          words.forEach((own, v) => {
            const lyric = beat.lyrics?.[v];
            if (lyric?.trim()) {
              own.push(quote(lyric.trim()), ...(/\s$/.test(lyric) ? [] : ['--']));
            } else {
              own.push('_');
            }
          });
        }
      }
      tempoUpTo(1);
      out.push(`        ${line.join(' ')} |`);
    });
    out.push('        \\bar "|."', '      }');
    if (two) {
      out.push(`      \\new TabVoice {`, '        \\voiceTwo');
      staff.bars.forEach((bar, b) => {
        const voice = bar.voices[1];
        const line =
          !voice || voice.isEmpty ? `s${part(masters[b]!.calculateDuration())}` : voice.beats.map((beat) => written(beat, bar)).join(' ');
        out.push(`        ${line} |`);
      });
      out.push('      }');
    }
    words.forEach((line, v) => {
      const stanza = verses > 1 ? `\\set stanza = "${v + 1}." ` : '';
      out.push(`      \\new Lyrics \\lyricsto "part${t + 1}" \\lyricmode { ${stanza}${line.join(' ')} }`);
    });
    out.push('    >>', ...(hands && staff.index === track.staves.length - 1 ? ['    >>'] : []));
  });
  out.push('  >>', '  \\layout { }', '  \\midi { }', '}');
  return `${out.join('\n')}\n`;
}
