import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import { registerChordCommands } from '@/project/chordCommands';
import { chordAt, chordsToText, repeatChords, textToChords, writeChords } from '@/project/chords';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { registerTimeCommands } from '@/project/timeCommands';
import { timelineOf } from '@/project/timeline';
import type { ChordEvent } from '@/project/types';

const BAR = 3840;
const timeline = timelineOf({ ppq: 960, tempoMap: [], meterMap: [] });
const waltz = timelineOf({ ppq: 960, tempoMap: [], meterMap: [{ bar: 0, numerator: 3, denominator: 4 }] });
const read = (text: string) => textToChords(text, timeline);
/** Bar and chord: "0 C, 1.5 G". */
const short = (chords: readonly ChordEvent[]) => chords.map((c) => `${c.tick / BAR} ${c.chord || '-'}`).join(', ');

describe('chords as text', () => {
  it('a bar between two lines, its chords spread evenly, and back again', () => {
    expect(short(read('C | Am | F G | % | - | C . . G7'))).toBe('0 C, 1 Am, 2 F, 2.5 G, 4 -, 5 C, 5.75 G7');
    for (const text of ['C | Am | F G | % | - | C . . G7', '% | C/G', 'C . . . . . . Dm7']) {
      expect(chordsToText(read(text), timeline)).toBe(text);
    }
    expect(chordsToText(textToChords('C . G | F', waltz), waltz)).toBe('C . G | F');
    expect(chordsToText([], timeline)).toBe('');
    // lines of bars, with lines at their ends too
    expect(short(read('| C | G |\n| Am | F |'))).toBe('0 C, 1 G, 2 Am, 3 F');
  });

  it('the same chord again is one long one', () => {
    expect(short(read('C | C | G | G'))).toBe('0 C, 2 G');
  });

  it('takes a chord sheet, a bar a chord', () => {
    expect(short(read('{title: X}\n[Verse]\n[Am]Hello [F]my [C/G]friend'))).toBe('0 Am, 1 F, 2 C/G');
    expect(short(read('Am        F\nA song about you\nC  G7\nand me'))).toBe('0 Am, 1 F, 2 C, 3 G7');
    expect(short(read('C G Am F'))).toBe('0 C, 1 G, 2 Am, 3 F');
  });

  it('reads the German H', () => {
    expect(short(read('Hm | G/H | H7'))).toBe('0 Bm, 1 G/B, 2 B7');
    expect(short(read('[Hm]Hallo [G]du'))).toBe('0 Bm, 1 G');
  });

  it('says what is no chord', () => {
    expect(() => read('C | Xm | G')).toThrow(expect.objectContaining({ code: 'chords.unknown', params: { text: 'Xm' } }));
    expect(() => read('only\nsome words')).toThrow(expect.objectContaining({ code: 'chords.unknown' }));
    expect(read('')).toEqual([]);
  });
});

describe('chords of a song', () => {
  it('are written over a stretch, and go on behind it as before', () => {
    const song = read('C | G | Am | F');
    expect(short(writeChords(song, BAR, 2 * BAR, [{ tick: BAR, chord: 'E7' }]))).toBe('0 C, 1 E7, 2 Am, 3 F');
    expect(short(writeChords(read('C'), BAR, 2 * BAR, [{ tick: BAR, chord: 'G' }]))).toBe('0 C, 1 G, 2 C');
    expect(short(writeChords(song, BAR, 3 * BAR, []))).toBe('0 C, 1 -, 3 F');
    expect(chordAt(song, 2.5 * BAR)).toBe('Am');
    expect(chordAt([], 0)).toBe('');
  });

  it('are repeated up to the end, the last time cut', () => {
    expect(short(repeatChords(read('C | G'), 2 * BAR, 5 * BAR))).toBe('0 C, 1 G, 2 C, 3 G, 4 C');
    // the last one held for two bars
    expect(short(repeatChords(read('C | G'), 3 * BAR, 6 * BAR))).toBe('0 C, 1 G, 3 C, 4 G');
    expect(short(repeatChords(read('% | C | G'), 3 * BAR, 5 * BAR))).toBe('1 C, 2 G, 3 C, 4 G');
  });
});

describe('chord commands', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('set, take away, undo – and bars that move take their chords along', async () => {
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
    registerChordCommands(commands, store);
    registerTimeCommands(commands, store, async () => ({ sampleRate: 48_000 }));
    const run = async (id: string, params: unknown) => {
      const result = await commands.execute(id, params);
      if (!result.ok) {
        throw result.error;
      }
    };
    const now = () => short(store.project.chords ?? []);
    await run('chord.set', { tick: 0, chord: ' C ' });
    await run('chord.set', { tick: BAR, chord: 'G' });
    await run('chord.set', { tick: 2 * BAR, chord: 'G' });
    expect(now()).toBe('0 C, 1 G');
    await run('chord.set', { tick: BAR, chord: 'Am' });
    expect(now()).toBe('0 C, 1 Am');
    await expect(run('chord.set', { tick: 0, chord: 'Hello' })).rejects.toMatchObject({ code: 'chords.unknown' });
    await run('chord.write', { chords: read('C | G | Am | F') });

    await run('time.move', { startBar: 2, endBar: 4, toBar: 0 });
    // the last chord went on behind its bar, and still does
    expect(now()).toBe('0 Am, 1 F, 2 C, 3 G, 4 F');
    history.undo();
    await run('time.move', { startBar: 0, endBar: 1, toBar: 2, copy: true });
    expect(now()).toBe('0 C, 1 G, 2 C, 3 Am, 4 F');
    history.undo();
    // a long chord cut by what is taken out goes on behind it
    await run('chord.write', { chords: read('C | % | % | G') });
    await run('time.remove', { startBar: 0, endBar: 2 });
    expect(now()).toBe('0 C, 1 G');
    await run('time.insert', { atBar: 1, bars: 2 });
    expect(now()).toBe('0 C, 3 G');
    await run('chord.remove', { tick: 0 });
    expect(now()).toBe('3 G');
    history.undo();
    expect(now()).toBe('0 C, 3 G');
  });
});
