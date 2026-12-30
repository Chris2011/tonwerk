import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import type { ClipTab } from '@/plugin-api';
import { notationEditorPlugin } from '@/plugins/builtin/notation-editor';
import { writeText } from '@/plugins/builtin/notation-editor/songText';
import * as staff from '@/plugins/builtin/notation-editor/staffEdit';
import * as tabs from '@/plugins/builtin/notation-editor/tabEdit';
import { fromScore } from '@/plugins/builtin/studio/fromScore';
import { registerClipCommands } from '@/project/clipCommands';
import { dynamicOf } from '@/project/dynamics';
import { registerProjectCommands } from '@/project/projectCommands';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { createProject } from '@/project/schema';
import { registerTabCommands } from '@/project/tabCommands';
import type { InstrumentTrack, Project } from '@/project/types';
import { withDottedAttributes } from '../fixtures/dottedAttributes';
import { songFormats } from '../fixtures/songFormats';

/**
 * Acceptance of the notation editor (MASTERPLAN 8, P9): one song – a tune and a guitar – written once with the tools of
 * the staff and the tab, once as text, is the same song; a change on one side is there on the other; and as a file for
 * Guitar Pro, MusicXML, MIDI and ABC it opens again with every note in its place. With the commands and plugins of the app.
 */
withDottedAttributes();
const { formats } = await songFormats();
const Q = 960;
const BAR = 3 * Q;

function editor() {
  setActivePinia(createPinia());
  const store = useProjectStore();
  const history = createProjectHistory(store);
  const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
  registerProjectCommands(commands, store, history, {} as never);
  registerClipCommands(commands, store, async () => ({ sampleRate: 1000, frames: 1000 }));
  registerTabCommands(commands, store);
  void notationEditorPlugin.activate({
    i18n: { registerMessages: () => {}, t: (key: string) => key.split('.').at(-2) },
    ui: { registerRoute: () => {} },
    project: { get: () => store.project },
    services: { get: () => formats },
    commands,
  } as never);
  const run = async <R>(id: string, params: unknown): Promise<R> => {
    const result = await commands.execute<R>(id, params);
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  };
  const clip = (id: string) => (store.project.tracks as InstrumentTrack[]).flatMap((t) => t.clips).find((c) => c.id === id)!;
  const text = (id: string, format: string) =>
    writeText(
      store.project,
      id,
      formats.list().find((f) => f.id === format)!,
    );
  const begin = async () => {
    store.project = createProject('Meadow');
    await run('project.setMaps', {
      tempoMap: [{ tick: 0, bpm: 92 }],
      meterMap: [{ bar: 0, numerator: 3, denominator: 4 }],
      keyMap: [{ tick: 0, tonic: 7, mode: 'major' }],
    });
    return {
      tune: await run<string>('notation-editor.add', { instrument: 'violin' }),
      guitar: await run<string>('notation-editor.add', { instrument: 'guitar' }),
    };
  };
  return { store, history, run, clip, text, begin };
}
type Editor = ReturnType<typeof editor>;

/** With the tools of the staff and the tab, as someone taps it. */
async function drawn({ begin, run, clip }: Editor) {
  const ids = await begin();
  let notes: staff.Notes = staff.setLevel(staff.put([], 0, 67, Q), 0, 2);
  const third = Q / 3;
  for (const [tick, pitch, ticks] of [
    [Q, 71, Q],
    [2 * Q, 74, Q],
    [BAR, 74, third],
    [BAR + third, 76, third],
    [BAR + 2 * third, 78, third],
    // over the bar line
    [BAR + Q, 79, 3 * Q],
    [2 * BAR + Q, 78, Q],
    [3 * BAR, 67, 3 * Q],
  ] as const) {
    notes = staff.put(notes, tick, pitch, ticks);
  }
  notes = staff.articulate(notes, { tick: 2 * BAR + Q }, 'staccato');
  notes = staff.toggle(staff.toggle(notes, 3 * BAR, 71, Q), 3 * BAR, 74, Q);
  notes = staff.setLevel(notes, 3 * BAR, 5);
  await run('noteClip.setNotes', { id: ids.tune, notes, lengthTicks: 4 * BAR });

  const ticks = () => BAR;
  let state = { tab: JSON.parse(JSON.stringify(clip(ids.guitar).tab)) as ClipTab, cursor: { bar: 0, beat: 0, string: 0 } };
  const beat = (length: tabs.Length, places: [string: number, fret: number][], technique?: tabs.Technique) => {
    let { tab } = state;
    for (const [string, fret] of places) {
      tab = tabs.putFret(tab, { ...state.cursor, string }, fret, length, ticks)!;
    }
    if (!places.length) {
      tab = tabs.putRest(tab, state.cursor, length, ticks)!;
    }
    if (technique) {
      tab = tabs.toggle(tab, { ...state.cursor, string: places[0]![0] }, technique)!;
    }
    state = tabs.forward(tab, state.cursor, ticks);
  };
  const [eighth, quarter, half] = [8, 4, 2].map((duration) => ({ duration, dots: 0 })) as [tabs.Length, tabs.Length, tabs.Length];
  beat(eighth, [[0, 3]], { type: 'hammer' });
  beat(eighth, [[0, 5]]);
  beat(quarter, [[1, 2]], { type: 'palmMute' });
  beat(quarter, []);
  beat({ duration: 2, dots: 1 }, [
    [1, 2],
    [2, 0],
    [3, 0],
  ]);
  beat(quarter, [[3, 7]], { type: 'bend', semitones: 2 });
  beat(half, [[4, 8]], { type: 'vibrato' });
  beat({ duration: 2, dots: 1 }, [
    [0, 3],
    [5, 3],
  ]);
  // the next bar, begun as the last one was full, goes again
  await run('noteClip.setTab', { id: ids.guitar, tab: tabs.removeBars(state.tab, 4) });
  return ids;
}

/** Typed: the tune in ABC, the tab in alphaTex. The song they stand in is in their first lines already. */
async function typed({ begin, run, text }: Editor) {
  const ids = await begin();
  await run('notation-editor.setText', {
    clipId: ids.tune,
    format: 'abc',
    text: 'T:Meadow\nM:3/4\nL:1/8\nQ:1/4=92\nK:G\n!p! G2 B2 d2 | (3def g4- | g2 .f2 z2 | !f! [GBd]6 |]\n',
  });
  const head = (await text(ids.guitar, 'alphatex')).replace(/(\\ks g\n)[^]*/, '$1');
  await run('notation-editor.setText', {
    clipId: ids.guitar,
    format: 'alphatex',
    text: `${head}3.6{h}.8 5.6.8 2.5{pm}.4 r.4 |\n(2.5 0.4 0.3).2{d} |\n7.3{be (0 4)}.4 8.2{v}.2 |\n(3.6 3.1).2{d}\n`,
  });
  return ids;
}

const music = ({ tracks, title, tempoMap, meterMap, keyMap }: Project) => ({
  title,
  tempoMap,
  meterMap,
  keyMap,
  parts: (tracks as InstrumentTrack[]).map(({ clips }) =>
    clips.map(({ startTick, lengthTicks, notes, tab }) => ({
      startTick,
      lengthTicks,
      tab,
      notes: [...notes].sort((a, b) => a.tick - b.tick || a.pitch - b.pitch),
    })),
  ),
});
/** What every program understands: where each note begins, how long it is and how high. */
const heard = (project: Project) =>
  (fromScore(project).tracks as InstrumentTrack[]).map(({ clips }) =>
    clips
      .flatMap((c) => c.notes.map((n) => [c.startTick + n.tick, n.durationTicks, n.pitch] as const))
      .sort((a, b) => a[0] - b[0] || a[2] - b[2]),
  );
const loudness = ({ tracks }: Project) => (tracks[0] as InstrumentTrack).clips[0]!.notes.map((n) => dynamicOf(n.velocity));
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

describe('notation editor: one song, drawn and typed', () => {
  let one: Editor;
  let ids: Awaited<ReturnType<typeof drawn>>;
  beforeEach(async () => {
    one = editor();
    ids = await drawn(one);
  });

  it('is the same song', async () => {
    const drawnSong = plain(music(one.store.project));
    const other = editor();
    await typed(other);
    expect(plain(music(other.store.project))).toEqual(drawnSong);
  });

  it('drawn in a full song, each side has what the other changed', async () => {
    const { run, clip, text, history } = one;
    const abc = await text(ids.tune, 'abc');
    // a typed note is on the staff, and the rest stays as it was
    const before = plain(clip(ids.tune).notes);
    await run('notation-editor.setText', { clipId: ids.tune, format: 'abc', text: abc.replace('B', 'c') });
    expect(clip(ids.tune).notes).toEqual(before.map((n) => (n.tick === Q ? { tick: Q, durationTicks: Q, pitch: 72, velocity: 50 } : n)));
    // one moved on the staff is in the text
    const higher = staff.transpose(clip(ids.tune).notes, { tick: 0 }, 2)!;
    await run('noteClip.setNotes', { id: ids.tune, notes: higher });
    expect(await text(ids.tune, 'abc')).toBe(abc.replace('B', 'c').replace('!p!G', '!p!A'));
    history.undo();
    history.undo();
    expect(await text(ids.tune, 'abc')).toBe(abc);

    const tex = await text(ids.guitar, 'alphatex');
    await run('notation-editor.setText', { clipId: ids.guitar, format: 'alphatex', text: tex.replace('5.6', '7.6') });
    const cursor = { bar: 0, beat: 1, string: 0 };
    const tab = plain(clip(ids.guitar).tab) as ClipTab;
    expect(tabs.noteAt(tab, cursor)).toEqual({ string: 0, fret: 7 });
    await run('noteClip.setTab', { id: ids.guitar, tab: tabs.putFret(tab, cursor, 8, { duration: 8, dots: 0 }, () => BAR) });
    expect(await text(ids.guitar, 'alphatex')).toBe(tex.replace('5.6', '8.6'));
  });

  it.each(['guitar-pro', 'musicxml', 'midi', 'abc'])('%s: opens again with every note in its place', async (id) => {
    const song = plain(one.store.project);
    const { data, extension } = await formats.write(plain(song), id);
    const again = await formats.read({ name: `Meadow.${extension}`, type: '', data: await data.arrayBuffer() });
    const notes = heard(again);
    if (id === 'midi') {
      // MIDI has no signs: staccato and palm mute are short notes there
      const short = [notes[0]!.find(([tick]) => tick === 2 * BAR + Q)!, notes[1]!.find(([tick]) => tick === Q)!] as unknown as number[][];
      for (const n of short) {
        expect(n[1]).toBeLessThan(Q);
        n[1] = Q;
      }
    } else {
      expect(loudness(fromScore(again))).toEqual(loudness(song));
    }
    expect(notes).toEqual(heard(song));
    expect([again.title, again.tempoMap, again.meterMap, again.keyMap]).toEqual([song.title, song.tempoMap, song.meterMap, song.keyMap]);
  });
});
