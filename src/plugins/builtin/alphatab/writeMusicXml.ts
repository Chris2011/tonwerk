import type * as AlphaTabModule from '@coderline/alphatab';
import type { model } from '@coderline/alphatab';
import { DYNAMICS } from '@/plugin-api';

type AlphaTab = typeof AlphaTabModule;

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
const TYPES: Record<number, string> = { 1: 'whole', 2: 'half', 4: 'quarter', 8: 'eighth', 16: '16th', 32: '32nd', 64: '64th' };
/** Chord symbols as MusicXML names their kind; the symbol itself goes along as the kind's text. */
const KINDS: Record<string, string> = {
  '': 'major',
  m: 'minor',
  '7': 'dominant',
  maj7: 'major-seventh',
  m7: 'minor-seventh',
  dim: 'diminished',
  dim7: 'diminished-seventh',
  aug: 'augmented',
  sus2: 'suspended-second',
  sus4: 'suspended-fourth',
  '6': 'major-sixth',
  m6: 'minor-sixth',
  '9': 'dominant-ninth',
};
/** Where a General MIDI drum sits on the five lines: kick low, snare in the middle, cymbals above. */
const DRUM_PLACE: Record<number, string> = {
  35: 'F4',
  36: 'F4',
  41: 'A4',
  43: 'A4',
  37: 'C5',
  38: 'C5',
  40: 'C5',
  45: 'D5',
  47: 'D5',
  48: 'E5',
  50: 'E5',
  51: 'F5',
  53: 'F5',
  59: 'F5',
  42: 'G5',
  44: 'G5',
  46: 'G5',
  49: 'A5',
  52: 'A5',
  55: 'A5',
  57: 'A5',
};

const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A MIDI note as step, alter and octave – with flats in flat keys. */
function spell(midi: number, flats: boolean, tag = ''): string {
  const [step, alter] = (flats ? FLAT : SHARP)[midi % 12]!;
  return `<${tag}step>${step}</${tag}step>${alter ? `<${tag}alter>${alter}</${tag}alter>` : ''}<${tag}octave>${Math.floor(midi / 12) - 1}</${tag}octave>`;
}

function harmony(name: string): string {
  const parts = /^([A-G])([#b]?)(.*?)(?:\/([A-G])([#b]?))?$/.exec(name);
  if (!parts) {
    return '';
  }
  const [, root, accidental, suffix = '', bass, bassAccidental] = parts;
  const alter = (a?: string) => (a === '#' ? 1 : a === 'b' ? -1 : 0);
  const rootAlter = alter(accidental);
  return (
    `<harmony><root><root-step>${root}</root-step>${rootAlter ? `<root-alter>${rootAlter}</root-alter>` : ''}</root>` +
    `<kind text="${esc(suffix)}">${KINDS[suffix] ?? 'other'}</kind>` +
    (bass
      ? `<bass><bass-step>${bass}</bass-step>${alter(bassAccidental) ? `<bass-alter>${alter(bassAccidental)}</bass-alter>` : ''}</bass>`
      : '') +
    '</harmony>'
  );
}

function clef(m: AlphaTab['model'], bar: model.Bar): string {
  const sign =
    bar.clef === m.Clef.Neutral
      ? '<sign>percussion</sign>'
      : bar.clef === m.Clef.F4
        ? '<sign>F</sign><line>4</line>'
        : '<sign>G</sign><line>2</line>';
  const octave = bar.clefOttava === m.Ottavia._8vb ? '<clef-octave-change>-1</clef-octave-change>' : '';
  return `<clef>${sign}${octave}</clef>`;
}

/**
 * An alphaTab score (as `projectToScore` builds it) as MusicXML 4.0, uncompressed: a part per track with notes, rests,
 * ties, chord symbols and lyrics; tempo, meter and key; tab parts with their tuning, capo, strings and frets; drums as
 * unpitched notes of General MIDI instruments. Own writer – alphaTab only reads MusicXML.
 * shortcut: of the tab techniques only ties are written; slides, bends and the rest when the notation editor (P9)
 * needs them.
 */
export function writeMusicXml(alphaTab: AlphaTab, score: model.Score): string {
  const m = alphaTab.model;
  const out: string[] = [
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
    '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">',
    '<score-partwise version="4.0">',
    `<work><work-title>${esc(score.title)}</work-title></work>`,
    `<identification>${score.artist ? `<creator type="composer">${esc(score.artist)}</creator>` : ''}<encoding><software>Tonwerk</software></encoding></identification>`,
    '<part-list>',
  ];
  const drumsOf = (track: model.Track) => [
    ...new Set(
      track.staves[0]!.bars.flatMap((b) => b.voices[0]?.beats.flatMap((beat) => beat.notes.map((n) => n.percussionArticulation)) ?? []),
    ),
  ];
  score.tracks.forEach((track, i) => {
    const id = `P${i + 1}`;
    const info = track.playbackInfo;
    const channel = `<midi-channel>${info.primaryChannel + 1}</midi-channel>`;
    const instruments = track.staves[0]!.isPercussion
      ? drumsOf(track)
          .map(
            (drum) =>
              `<score-instrument id="${id}-I${drum}"><instrument-name>${drum}</instrument-name></score-instrument>` +
              `<midi-instrument id="${id}-I${drum}">${channel}<midi-unpitched>${drum + 1}</midi-unpitched></midi-instrument>`,
          )
          .join('')
      : `<score-instrument id="${id}-I1"><instrument-name>${esc(track.name)}</instrument-name></score-instrument>` +
        `<midi-instrument id="${id}-I1">${channel}<midi-program>${info.program + 1}</midi-program></midi-instrument>`;
    out.push(`<score-part id="${id}"><part-name>${esc(track.name)}</part-name>${instruments}</score-part>`);
  });
  out.push('</part-list>');

  score.tracks.forEach((track, i) => {
    const id = `P${i + 1}`;
    const staff = track.staves[0]!;
    // alphaTab gives drum staves strings too: they are none to write
    const strings = staff.isStringed && !staff.isPercussion ? staff.stringTuning.tunings : [];
    /** By verse. */
    const inWord: boolean[] = [];
    const slurred: boolean[] = [];
    const two = track.staves.length > 1;
    out.push(`<part id="${id}">`);
    score.masterBars.forEach((master, b) => {
      const before = score.masterBars[b - 1];
      const flats = master.keySignature < 0;
      out.push(`<measure number="${b + 1}">`);
      const attributes = [
        b === 0 ? '<divisions>960</divisions>' : '',
        !before || before.keySignature !== master.keySignature || before.keySignatureType !== master.keySignatureType
          ? `<key><fifths>${master.keySignature}</fifths><mode>${(master.keySignatureType as number) === 1 ? 'minor' : 'major'}</mode></key>`
          : '',
        !before ||
        before.timeSignatureNumerator !== master.timeSignatureNumerator ||
        before.timeSignatureDenominator !== master.timeSignatureDenominator
          ? `<time><beats>${master.timeSignatureNumerator}</beats><beat-type>${master.timeSignatureDenominator}</beat-type></time>`
          : '',
        // a tab is a staff of its own kind: the TAB clef, so notation programs draw strings and frets
        b === 0 && two ? `<staves>${track.staves.length}</staves>` : '',
        b === 0
          ? strings.length
            ? `<clef><sign>TAB</sign><line>5</line></clef>`
            : track.staves.map((part, s) => clef(m, part.bars[0]!).replace('<clef>', two ? `<clef number="${s + 1}">` : '<clef>')).join('')
          : '',
        b === 0 && strings.length
          ? `<staff-details><staff-lines>${strings.length}</staff-lines>${[...strings]
              .reverse()
              .map((midi, line) => `<staff-tuning line="${line + 1}">${spell(midi, false, 'tuning-')}</staff-tuning>`)
              .join('')}${staff.capo ? `<capo>${staff.capo}</capo>` : ''}</staff-details>`
          : '',
      ].join('');
      if (attributes) {
        out.push(`<attributes>${attributes}</attributes>`);
      }
      if (i === 0) {
        for (const tempo of master.tempoAutomations) {
          out.push(
            `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${tempo.value}</per-minute></metronome></direction-type><sound tempo="${tempo.value}"/></direction>`,
          );
        }
      }
      // one staff after the other (or voice: only tabs have two, on their one staff), each from the start of the bar
      const beats = track.staves.flatMap((part, s) =>
        part.bars[b]!.voices.filter((voice, v) => !v || !voice.isEmpty).flatMap((voice, v) =>
          voice.beats.map((beat, at) => ({ beat, part, s, v, at })),
        ),
      );
      for (const { beat, part, s, v, at } of beats) {
        const on = two ? `<staff>${s + 1}</staff>` : '';
        if (s + v > 0 && at === 0) {
          out.push(`<backup><duration>${master.calculateDuration()}</duration></backup>`);
        }
        if (beat.chordId) {
          out.push(harmony(part.chords?.get(beat.chordId)?.name ?? beat.chordId).replace('</harmony>', `${on}</harmony>`));
        }
        const length = `<duration>${beat.playbackDuration}</duration>`;
        const look = `<voice>${s + v + 1}</voice><type>${TYPES[beat.duration] ?? 'quarter'}</type>${'<dot/>'.repeat(beat.dots)}${
          beat.hasTuplet
            ? `<time-modification><actual-notes>${beat.tupletNumerator}</actual-notes><normal-notes>${beat.tupletDenominator}</normal-notes></time-modification>`
            : ''
        }${on}`;
        const together = beat.tupletGroup?.beats;
        const tuplet =
          (together?.[0] === beat ? '<tuplet type="start" number="1"/>' : '') +
          (together?.at(-1) === beat ? '<tuplet type="stop" number="1"/>' : '');
        if (!beat.notes.length) {
          out.push(`<note><rest/>${length}${look}${tuplet && `<notations>${tuplet}</notations>`}</note>`);
          continue;
        }
        if (beat.text) {
          out.push(`<direction placement="above"><direction-type><words>${esc(beat.text)}</words></direction-type>${on}</direction>`);
        }
        if (beat.showDynamics) {
          out.push(
            `<direction placement="below"><direction-type><dynamics><${DYNAMICS[beat.dynamics]!.name}/></dynamics></direction-type>${on}</direction>`,
          );
        }
        // one slur from the first bound note to the one the last is bound to
        const slur = beat.isLegatoOrigin === !!slurred[s] ? '' : `<slur type="${slurred[s] ? 'stop' : 'start'}" number="${s + 1}"/>`;
        slurred[s] = beat.isLegatoOrigin;
        beat.notes.forEach((note, n) => {
          const ties = (note.isTieDestination ? '<tie type="stop"/>' : '') + (note.isTieOrigin ? '<tie type="start"/>' : '');
          const tied = (note.isTieDestination ? '<tied type="stop"/>' : '') + (note.isTieOrigin ? '<tied type="start"/>' : '');
          const drum = note.percussionArticulation;
          const place = DRUM_PLACE[drum] ?? 'E5';
          const head = staff.isPercussion
            ? `<unpitched><display-step>${place[0]}</display-step><display-octave>${place[1]}</display-octave></unpitched>${length}${ties}<instrument id="${id}-I${drum}"/>`
            : `<pitch>${spell(note.realValue, flats)}</pitch>${length}${ties}`;
          const technical = strings.length
            ? `<technical><string>${strings.length - note.string + 1}</string><fret>${note.fret}</fret></technical>`
            : '';
          const staccato = note.isStaccato ? '<articulations><staccato/></articulations>' : '';
          const marks = tied + (n === 0 ? slur + tuplet : '') + technical + staccato;
          const notations = marks ? `<notations>${marks}</notations>` : '';
          const lyric = (n === 0 ? (beat.lyrics ?? []) : []).map((words, verse) => {
            if (!words) {
              return '';
            }
            const ends = /\s$/.test(words);
            const syllabic = ends ? (inWord[verse] ? 'end' : 'single') : inWord[verse] ? 'middle' : 'begin';
            inWord[verse] = !ends;
            return `<lyric number="${verse + 1}"><syllabic>${syllabic}</syllabic><text>${esc(words.trim())}</text></lyric>`;
          });
          out.push(`<note>${n > 0 ? '<chord/>' : ''}${head}${look}${notations}${lyric.join('')}</note>`);
        });
      }
      out.push('</measure>');
    });
    out.push('</part>');
  });
  out.push('</score-partwise>');
  return out.join('\n');
}
