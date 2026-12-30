import type * as AlphaTabModule from '@coderline/alphatab';
import type { model } from '@coderline/alphatab';
import { DYNAMICS, zip } from '@/plugin-api';

type AlphaTab = typeof AlphaTabModule;

/**
 * MuseScore's instruments (its own ids) by General MIDI program, nearest first: with them MuseScore picks its own
 * sound for each part again – MuseSounds where they are installed. From MuseScore's `instruments.xml`.
 */
const INSTRUMENTS: [last: number, id: string, instrumentId: string][] = [
  [3, 'piano', 'keyboard.piano'],
  [7, 'electric-piano', 'keyboard.piano.electric'],
  [11, 'vibraphone', 'pitched-percussion.vibraphone'],
  [15, 'marimba', 'pitched-percussion.marimba'],
  [20, 'organ', 'keyboard.organ'],
  [21, 'accordion', 'keyboard.accordion'],
  [22, 'harmonica', 'wind.reed.harmonica'],
  [23, 'accordion', 'keyboard.accordion'],
  [24, 'guitar-nylon', 'pluck.guitar.nylon-string'],
  [25, 'guitar-steel', 'pluck.guitar.acoustic'],
  [31, 'electric-guitar', 'pluck.guitar.electric'],
  [32, 'acoustic-bass', 'pluck.bass.acoustic'],
  [34, 'bass-guitar', 'pluck.bass'],
  [35, 'fretless-electric-bass', 'pluck.bass.fretless'],
  [39, 'bass-guitar', 'pluck.bass'],
  [40, 'violin', 'strings.violin'],
  [41, 'viola', 'strings.viola'],
  [42, 'violoncello', 'strings.cello'],
  [43, 'contrabass', 'strings.contrabass'],
  [45, 'strings', 'strings.group'],
  [46, 'harp', 'pluck.harp'],
  [51, 'strings', 'strings.group'],
  [55, 'voice', 'voice.vocals'],
  [56, 'bb-trumpet', 'brass.trumpet.bflat'],
  [57, 'trombone', 'brass.trombone'],
  [58, 'tuba', 'brass.tuba'],
  [63, 'horn', 'brass.french-horn'],
  [65, 'alto-saxophone', 'wind.reed.saxophone.alto'],
  [67, 'tenor-saxophone', 'wind.reed.saxophone.tenor'],
  [69, 'oboe', 'wind.reed.oboe'],
  [70, 'bassoon', 'wind.reed.bassoon'],
  [71, 'bb-clarinet', 'wind.reed.clarinet.bflat'],
  [79, 'flute', 'wind.flutes.flute'],
  [103, 'pad-synth', 'synth.pad'],
  [105, 'banjo', 'pluck.banjo'],
  [127, 'piano', 'keyboard.piano'],
];
const DRUMS = ['drumset', 'drum.group.set'] as const;
const VALUES: Record<number, string> = { 1: 'whole', 2: 'half', 4: 'quarter', 8: 'eighth', 16: '16th', 32: '32nd', 64: '64th' };
/** Tonal pitch classes (14 = C, a fifth up one more) of the twelve notes, with sharps and with flats. */
const SHARP_TPC = [14, 21, 16, 23, 18, 13, 20, 15, 22, 17, 24, 19];
const FLAT_TPC = [14, 9, 16, 11, 18, 13, 8, 15, 10, 17, 12, 19];
const LETTER_TPC: Record<string, number> = { F: 13, C: 14, G: 15, D: 16, A: 17, E: 18, B: 19 };

const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a) || 1);
/** Ticks (960 a quarter) as MuseScore's fraction of a whole note, e.g. "3/8". */
const fraction = (ticks: number) => {
  const d = 3840 / gcd(ticks, 3840);
  return `${(ticks * d) / 3840}/${d}`;
};
const tpcOf = (name: string) => LETTER_TPC[name[0]!]! + (name[1] === '#' ? 7 : name[1] === 'b' ? -7 : 0);

function harmony(name: string): string {
  const parts = /^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(name);
  if (!parts) {
    return '';
  }
  const [, root, suffix, bass] = parts;
  return `<Harmony><root>${tpcOf(root!)}</root>${suffix ? `<name>${esc(suffix)}</name>` : ''}${bass ? `<base>${tpcOf(bass)}</base>` : ''}</Harmony>`;
}

/** The brace round the two staves of a piano, and its bar lines through both. */
const BRACE = '<bracket type="1" span="2" col="0" visible="1"/><barLineSpan>1</barLineSpan>';
function clefName(m: AlphaTab['model'], bar: model.Bar | undefined): string {
  if (!bar || bar.clef === m.Clef.Neutral) {
    return 'PERC';
  }
  const octave = bar.clefOttava === m.Ottavia._8vb ? '8vb' : '';
  return (bar.clef === m.Clef.F4 ? 'F' : 'G') + octave;
}

/** Where a beat sits: its bar and its place in the bar (ticks). */
function placeOf(beat: model.Beat): { bar: number; at: number } {
  const bar = beat.voice.bar;
  return { bar: bar.index, at: beat.absolutePlaybackStart - bar.masterBar.start };
}

/** MuseScore's link from one tied note to the other: how many bars and how far within them. */
function location(from: model.Beat, to: model.Beat): string {
  const [a, b] = [placeOf(from), placeOf(to)];
  const bars = b.bar - a.bar;
  const ticks = b.at - a.at;
  return `<location>${bars ? `<measures>${bars}</measures>` : ''}${ticks ? `<fractions>${fraction(ticks)}</fractions>` : ''}</location>`;
}

/**
 * An alphaTab score (as `projectToScore` builds it) as a MuseScore 4 score (`.mscx`): a part per track with MuseScore's
 * nearest instrument, its tab (strings and frets) or drum kit; notes, rests, ties, chord symbols, lyrics; tempo,
 * meter and key. Own writer from what MuseScore itself writes (MuseScore is GPL: no code taken).
 * shortcut: a second voice only in tabs; written at concert pitch (no transposing instruments); the MuseSounds an opened score had
 * chosen are not kept – MuseScore picks its own sound for each instrument.
 */
export function writeMscx(alphaTab: AlphaTab, score: model.Score): string {
  const m = alphaTab.model;
  const out: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<museScore version="4.50">',
    '<Score>',
    '<Division>480</Division>',
    `<metaTag name="workTitle">${esc(score.title)}</metaTag>`,
    `<metaTag name="composer">${esc(score.artist)}</metaTag>`,
  ];
  const staves = score.tracks.flatMap((track) => track.staves);
  score.tracks.forEach((track, i) => {
    const staff = track.staves[0]!;
    const strings = staff.isStringed && !staff.isPercussion ? staff.stringTuning.tunings : [];
    const program = track.playbackInfo.program;
    const [id, instrumentId] = staff.isPercussion ? DRUMS : INSTRUMENTS.find(([last]) => program <= last)!.slice(1);
    const type = staff.isPercussion
      ? '<StaffType group="percussion"><name>perc5Line</name></StaffType>'
      : strings.length
        ? `<StaffType group="tablature"><name>tab6StrCommon</name><lines>${strings.length}</lines></StaffType>`
        : '<StaffType group="pitched"><name>stdNormal</name></StaffType>';
    const stringData = strings.length
      ? `<StringData><frets>24</frets>${[...strings]
          .reverse()
          .map((s) => `<string>${s}</string>`)
          .join('')}</StringData>`
      : '';
    out.push(
      `<Part id="${i + 1}">${track.staves.map((s, n) => `<Staff id="${staves.indexOf(s) + 1}">${type}${n ? `<defaultClef>${clefName(m, s.bars[0])}</defaultClef>` : track.staves.length > 1 ? BRACE : ''}</Staff>`).join('')}<trackName>${esc(track.name)}</trackName>` +
        `<Instrument id="${id}"><longName>${esc(track.name)}</longName><trackName>${esc(track.name)}</trackName>` +
        `<instrumentId>${instrumentId}</instrumentId>${staff.isPercussion ? '<useDrumset>1</useDrumset>' : ''}` +
        `<concertClef>${clefName(m, staff.bars[0])}</concertClef>${track.staves
          .slice(1)
          .map((s, n) => `<clef staff="${n + 2}">${clefName(m, s.bars[0])}</clef>`)
          .join('')}${stringData}` +
        `<Channel>${staff.isPercussion ? '<controller ctrl="0" value="1"/>' : ''}<program value="${staff.isPercussion ? 0 : program}"/></Channel></Instrument></Part>`,
    );
  });

  staves.forEach((staff, i) => {
    const strings = staff.isStringed && !staff.isPercussion ? staff.stringTuning.tunings : [];
    /** By verse. */
    const inWord: boolean[] = [];
    out.push(`<Staff id="${i + 1}">`);
    if (i === 0) {
      out.push(
        `<VBox><height>10</height><Text><style>title</style><text>${esc(score.title)}</text></Text>${score.artist ? `<Text><style>composer</style><text>${esc(score.artist)}</text></Text>` : ''}</VBox>`,
      );
    }
    staff.bars.forEach((bar, b) => {
      const master = bar.masterBar;
      const before = score.masterBars[b - 1];
      const flats = bar.keySignature < 0;
      out.push('<Measure><voice>');
      if (!staff.isPercussion && (b === 0 || staff.bars[b - 1]!.keySignature !== bar.keySignature)) {
        out.push(`<KeySig><concertKey>${bar.keySignature}</concertKey></KeySig>`);
      }
      if (
        !before ||
        before.timeSignatureNumerator !== master.timeSignatureNumerator ||
        before.timeSignatureDenominator !== master.timeSignatureDenominator
      ) {
        out.push(`<TimeSig><sigN>${master.timeSignatureNumerator}</sigN><sigD>${master.timeSignatureDenominator}</sigD></TimeSig>`);
      }
      const tempos = i === 0 ? [...master.tempoAutomations] : [];
      const beats = bar.voices[0]?.beats ?? [];
      if (!beats.length) {
        out.push(
          `<Rest><durationType>measure</durationType><duration>${master.timeSignatureNumerator}/${master.timeSignatureDenominator}</duration></Rest>`,
        );
      }
      const second = bar.voices[1];
      for (const beat of [...beats, ...(second && !second.isEmpty ? second.beats : [])]) {
        if (beat.voice === second && !beat.index) {
          out.push('</voice><voice>');
        }
        const at = placeOf(beat).at / master.calculateDuration();
        while (tempos.length && tempos[0]!.ratioPosition <= at + 1e-9) {
          const bpm = Math.round(tempos.shift()!.value * 100) / 100;
          out.push(
            `<Tempo><tempo>${Math.round((bpm / 60) * 1e6) / 1e6}</tempo><followText>1</followText><text><sym>metNoteQuarterUp</sym> = ${bpm}</text></Tempo>`,
          );
        }
        if (beat.chordId) {
          out.push(harmony(staff.chords?.get(beat.chordId)?.name ?? beat.chordId));
        }
        const value = `${beat.dots ? `<dots>${beat.dots}</dots>` : ''}<durationType>${VALUES[beat.duration] ?? 'quarter'}</durationType>`;
        const together = beat.tupletGroup?.beats;
        const end = together?.at(-1) === beat ? '<endTuplet/>' : '';
        if (together?.[0] === beat) {
          const [notes, time] = [beat.tupletNumerator, beat.tupletDenominator];
          // so many of these fill the group
          const base = (3840 * time) / together.reduce((sum, one) => sum + one.playbackDuration, 0);
          out.push(
            `<Tuplet><normalNotes>${time}</normalNotes><actualNotes>${notes}</actualNotes><baseNote>${VALUES[base] ?? VALUES[beat.duration] ?? 'eighth'}</baseNote><Number><style>tuplet</style><text>${notes}</text></Number></Tuplet>`,
          );
        }
        if (beat.showDynamics) {
          const { name, velocity } = DYNAMICS[beat.dynamics]!;
          out.push(`<Dynamic><subtype>${name}</subtype><velocity>${velocity}</velocity></Dynamic>`);
        }
        if (!beat.notes.length) {
          out.push(`<Rest>${value}</Rest>${end}`);
          continue;
        }
        const lyric = (beat.lyrics ?? []).map((words, v) => {
          if (!words) {
            return '';
          }
          const ends = /\s$/.test(words);
          const syllabic = ends ? (inWord[v] ? 'end' : '') : inWord[v] ? 'middle' : 'begin';
          inWord[v] = !ends;
          return `<Lyrics>${v ? `<no>${v}</no>` : ''}${syllabic ? `<syllabic>${syllabic}</syllabic>` : ''}<text>${esc(words.trim())}</text></Lyrics>`;
        });
        const notes = beat.notes.map((note) => {
          const pitch = staff.isPercussion ? note.percussionArticulation : note.realValue;
          const ties =
            (note.isTieOrigin && note.tieDestination
              ? `<Spanner type="Tie"><Tie/><next>${location(beat, note.tieDestination.beat)}</next></Spanner>`
              : '') +
            (note.isTieDestination && note.tieOrigin
              ? `<Spanner type="Tie"><prev>${location(beat, note.tieOrigin.beat)}</prev></Spanner>`
              : '');
          const tab = strings.length ? `<fret>${note.fret}</fret><string>${strings.length - note.string}</string>` : '';
          return `<Note>${ties}<pitch>${pitch}</pitch><tpc>${(flats ? FLAT_TPC : SHARP_TPC)[pitch % 12]}</tpc>${tab}${note.isDead ? '<dead>1</dead>' : ''}</Note>`;
        });
        if (beat.text) {
          out.push(`<StaffText><text>${esc(beat.text)}</text></StaffText>`);
        }
        const dot = beat.notes.some((n) => n.isStaccato) ? '<Articulation><subtype>articStaccatoAbove</subtype></Articulation>' : '';
        const [last, next] = [beat.previousBeat, beat.nextBeat];
        // one slur a step: bound to the next beat, and the end of the one before
        const slurs =
          (beat.isLegatoOrigin && next ? `<Spanner type="Slur"><Slur/><next>${location(beat, next)}</next></Spanner>` : '') +
          (last?.isLegatoOrigin ? `<Spanner type="Slur"><prev>${location(beat, last)}</prev></Spanner>` : '');
        out.push(`<Chord>${value}${lyric.join('')}${dot}${slurs}${notes.join('')}</Chord>${end}`);
      }
      out.push('</voice></Measure>');
    });
    out.push('</Staff>');
  });
  out.push('</Score>', '</museScore>');
  return out.join('\n');
}

/** The `.mscz` MuseScore saves: a ZIP with the score and the container that names it. */
export async function writeMscz(mscx: string): Promise<Blob> {
  const container =
    '<?xml version="1.0" encoding="UTF-8"?>\n<container><rootfiles><rootfile full-path="score.mscx"/></rootfiles></container>\n';
  return zip([
    { name: 'META-INF/container.xml', data: new Blob([container], { type: 'application/xml' }) },
    { name: 'score.mscx', data: new Blob([mscx], { type: 'application/xml' }) },
  ]);
}
