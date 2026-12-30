import type { model } from '@coderline/alphatab';
import { DYNAMICS } from '@/plugin-api';

const SHARP = ['c', 'cs', 'd', 'ds', 'e', 'f', 'fs', 'g', 'gs', 'a', 'as', 'b'];
const FLAT = ['c', 'df', 'd', 'ef', 'e', 'f', 'gf', 'g', 'af', 'a', 'bf', 'b'];
/** alphaTab's numbers: `KeySignatureType.Minor`, `Clef.F4`, `Ottavia._8vb`. */
const MINOR = 1;
const F4 = 3;
const OCTAVE_BELOW = 3;

const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** The key as attributes, which every reader knows (MuseScore passes over a `keySig` element). */
const keyOf = (bar: model.Bar | undefined) => {
  const fifths = bar?.keySignature ?? 0;
  const sig = fifths === 0 ? '0' : `${Math.abs(fifths)}${fifths > 0 ? 's' : 'f'}`;
  return ` keysig="${sig}" key.mode="${(bar?.keySignatureType as number) === MINOR ? 'minor' : 'major'}"`;
};

/**
 * An alphaTab score (as `projectToScore` builds it) as MEI 5 (common Western notation), with a writer of our own: a
 * staff per track with its name, MIDI instrument and clef; notes, chords, rests, ties, tuplets, dynamics, words, chord
 * symbols, tempo;
 * meter and key with their changes. Tabs are written as notation.
 * The second voice of a tab is a second layer; the hands of a piano are two staves in a brace.
 */
export function writeMei(score: model.Score): string {
  let count = 0;
  const id = (kind: string) => `${kind}${++count}`;
  const ids = new Map<model.Note, string>();
  for (const track of score.tracks) {
    for (const beat of track.staves.flatMap((s) => s.bars.flatMap((b) => b.voices.flatMap((v) => v.beats)))) {
      beat.notes.forEach((n) => ids.set(n, id('n')));
    }
  }
  const staves = score.tracks.flatMap((track) => track.staves);
  const first = score.masterBars[0];
  const out = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.1+basic">',
    '<meiHead><fileDesc>',
    `<titleStmt><title>${esc(score.title)}</title>${
      score.artist ? `<respStmt><persName role="composer">${esc(score.artist)}</persName></respStmt>` : ''
    }</titleStmt>`,
    '<pubStmt/>',
    '</fileDesc></meiHead>',
    '<music><body><mdiv><score>',
    '<scoreDef><staffGrp>',
  ];
  staves.forEach((staff, i) => {
    const { track } = staff;
    const hands = track.staves.length > 1;
    const label = `<label>${esc(track.name)}</label>`;
    const bar = staff.bars[0];
    const drums = staff.isPercussion;
    if (hands && !staff.index) {
      out.push(`<staffGrp symbol="brace" bar.thru="true">${label}`);
    }
    const clef = drums
      ? '<clef shape="perc"/>'
      : `<clef ${(bar?.clef as number) === F4 ? 'shape="F" line="4"' : 'shape="G" line="2"'}${
          (bar?.clefOttava as number) === OCTAVE_BELOW ? ' dis="8" dis.place="below"' : ''
        }/>`;
    out.push(
      `<staffDef n="${i + 1}" lines="5" meter.count="${first?.timeSignatureNumerator ?? 4}" meter.unit="${first?.timeSignatureDenominator ?? 4}"${drums ? '' : keyOf(bar)}>` +
        `${hands ? '' : label}<instrDef${drums ? ' midi.channel="9"' : ''} midi.instrnum="${drums ? 0 : track.playbackInfo.program}"/>` +
        `${clef}</staffDef>`,
      ...(hands && staff.index === track.staves.length - 1 ? ['</staffGrp>'] : []),
    );
  });
  out.push('</staffGrp></scoreDef>', '<section>');

  /** By staff and verse. */
  const inWord = staves.map((): boolean[] => []);
  score.masterBars.forEach((master, b) => {
    const before = score.masterBars[b - 1];
    const lead = staves.find((s) => !s.isPercussion);
    const key = lead?.bars[b];
    const keyBefore = b > 0 ? lead?.bars[b - 1] : undefined;
    const meterChange =
      !!before &&
      (before.timeSignatureNumerator !== master.timeSignatureNumerator ||
        before.timeSignatureDenominator !== master.timeSignatureDenominator);
    const keyChange =
      !!key && !!keyBefore && (key.keySignature !== keyBefore.keySignature || key.keySignatureType !== keyBefore.keySignatureType);
    if (meterChange || keyChange) {
      out.push(
        `<scoreDef${meterChange ? ` meter.count="${master.timeSignatureNumerator}" meter.unit="${master.timeSignatureDenominator}"` : ''}${
          keyChange ? keyOf(key) : ''
        }/>`,
      );
    }
    out.push(`<measure n="${b + 1}"${b === score.masterBars.length - 1 ? ' right="end"' : ''}>`);
    const marks: string[] = [];
    for (const tempo of master.tempoAutomations) {
      // a beat of the meter, counted from 1
      const beat = 1 + tempo.ratioPosition * master.timeSignatureNumerator;
      const bpm = Math.round(tempo.value * 100) / 100;
      marks.push(
        `<tempo staff="1" tstamp="${Math.round(beat * 1000) / 1000}" midi.bpm="${bpm}" mm="${bpm}" mm.unit="4">\u2669 = ${bpm}</tempo>`,
      );
    }
    staves.forEach((staff, s) => {
      const bar = staff.bars[b];
      const names = (bar?.keySignature ?? 0) < 0 ? FLAT : SHARP;
      const eventOf = (beat: model.Beat): string => {
        const dur = `dur="${beat.duration}"${beat.dots ? ` dots="${beat.dots}"` : ''}`;
        if (!beat.notes.length) {
          return `<rest ${dur}/>`;
        }
        const open = inWord[s]!;
        const verses = (beat.lyrics ?? []).map((lyric, v) => {
          if (!lyric.trim()) {
            return '';
          }
          const ends = /\s$/.test(lyric);
          const place = ends ? (open[v] ? ' wordpos="t"' : '') : open[v] ? ' con="d" wordpos="m"' : ' con="d" wordpos="i"';
          open[v] = !ends;
          return `<verse n="${v + 1}"><syl${place}>${esc(lyric.trim())}</syl></verse>`;
        });
        const verse = verses.join('');
        const single = beat.notes.length === 1;
        const notes = beat.notes.map((note) => {
          const pitch = staff.isPercussion ? note.percussionArticulation : note.realValue;
          const name = names[pitch % 12]!;
          if (note.isTieOrigin && note.tieDestination) {
            marks.push(`<tie startid="#${ids.get(note)}" endid="#${ids.get(note.tieDestination)}"/>`);
          }
          return (
            `<note xml:id="${ids.get(note)}"${single ? ` ${dur}` : ''} pname="${name[0]}" oct="${Math.floor(pitch / 12) - 1}"` +
            `${name[1] ? ` accid.ges="${name[1]}"` : ''}>${single ? verse : ''}</note>`
          );
        });
        const chordId = single ? ids.get(beat.notes[0]!) : id('c');
        if (beat.chordId) {
          marks.push(`<harm staff="${s + 1}" startid="#${chordId}">${esc(staff.chords?.get(beat.chordId)?.name ?? beat.chordId)}</harm>`);
        }
        if (beat.showDynamics) {
          marks.push(`<dynam staff="${s + 1}" startid="#${chordId}">${DYNAMICS[beat.dynamics]!.name}</dynam>`);
        }
        return single ? notes[0]! : `<chord xml:id="${chordId}" ${dur}>${notes.join('')}${verse}</chord>`;
      };
      const eventsOf = (beats: readonly model.Beat[]) =>
        beats.map((beat) => {
          const together = beat.tupletGroup?.beats;
          const begin = together?.[0] === beat ? `<tuplet num="${beat.tupletNumerator}" numbase="${beat.tupletDenominator}">` : '';
          return begin + eventOf(beat) + (together?.at(-1) === beat ? '</tuplet>' : '');
        });
      const layers = (bar?.voices ?? []).filter((voice, v) => !v || !voice.isEmpty).map((voice) => eventsOf(voice.beats).join(''));
      out.push(
        `<staff n="${s + 1}">${(layers.length ? layers : ['']).map((layer, v) => `<layer n="${v + 1}">${layer || '<mRest/>'}</layer>`).join('')}</staff>`,
      );
    });
    out.push(...marks, '</measure>');
  });
  out.push('</section>', '</score></mdiv></body></music>', '</mei>');
  return `${out.join('\n')}\n`;
}
