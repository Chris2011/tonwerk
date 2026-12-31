import { runInNewContext } from 'node:vm';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import type { CommandInfo } from '@/plugin-api';
import { EXAMPLES } from '@/plugins/builtin/scripting/examples';
import { GENERATORS, keyName, scriptOf, usual, type Generator, type GeneratorId } from '@/plugins/builtin/scripting/generators';
import de from '@/plugins/builtin/scripting/i18n/de.json';
import en from '@/plugins/builtin/scripting/i18n/en.json';
import { programOf, resultOf, type ScriptResult } from '@/plugins/builtin/scripting/sandbox';
import { dataOf } from '@/plugins/builtin/scripting/song';
import { takeSteps } from '@/plugins/builtin/scripting/steps';
import { MEMBERS, OF_TRACK, paintScript, suggestScript } from '@/plugins/builtin/scripting/typing';
import { registerChordCommands } from '@/project/chordCommands';
import { registerClipCommands } from '@/project/clipCommands';
import { TonwerkDb } from '@/shared/storage/db';
import { registerProjectCommands } from '@/project/projectCommands';
import { createProjectRepo } from '@/project/projectRepo';
import { createProjectSession } from '@/project/projectSession';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import type { InstrumentTrack } from '@/project/types';

let dbs = 0;
beforeEach(() => setActivePinia(createPinia()));

/** The app's side with real commands; a script runs as in the worker, only without its walls. */
function setup() {
  const store = useProjectStore();
  const history = createProjectHistory(store);
  const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
  const last = { get: async () => undefined, set: async () => {} };
  const repo = createProjectRepo(new TonwerkDb(`scripting-${++dbs}`));
  registerProjectCommands(
    commands,
    store,
    history,
    createProjectSession(store, history, repo, last, async () => () => {}),
  );
  registerClipCommands(commands, store, async () => ({ sampleRate: 1000, frames: 5000 }));
  registerChordCommands(commands, store);
  const list = () => commands.list().map((c) => ({ id: c.id, undoable: c.undoable ?? false, remote: c.remote ?? true }) as CommandInfo);
  const ctx = { commands: { list, execute: commands.execute.bind(commands) }, i18n: { t: (key: string) => key } };
  commands.register({
    id: 'test.apply',
    title: 'Script',
    undoable: true,
    run: (steps: ScriptResult['steps']) => takeSteps(ctx as never, steps),
  });

  const script = async (code: string) =>
    resultOf(
      await new Promise<string>((postMessage) => {
        runInNewContext(programOf(code, dataOf(store.project)).source, { postMessage });
      }),
    );
  async function run(code: string) {
    const made = await script(code);
    const result = await commands.execute('test.apply', made.steps);
    if (!result.ok) {
      throw result.error;
    }
    return made;
  }
  const track = (at = 0) => store.project.tracks[at] as InstrumentTrack;
  const notes = (at = 0) => track(at).clips.flatMap((c) => c.notes.map((n) => `${(c.startTick + n.tick) / 960}:${n.pitch}`));
  return { store, history, script, run, track, notes };
}

describe('scripts', () => {
  it('write tracks and notes, as one step to undo', async () => {
    const { store, history, run, track, notes } = setup();
    await run(`tw.tempo(90)
const bass = tw.addTrack('Low', 'bass')
bass.add({ start: 4, note: 'c,' }, { start: 5.5, length: 0.5, note: 'f#', velocity: 200 })
bass.add({ start: 0, note: ['c', 60.2, 'bb,'] }).set({ volumeDb: -6 })
tw.addTrack('Kit', 'drums').add({ start: 0, note: 'Kick' })`);
    expect(store.project.tempoMap[0]!.bpm).toBe(90);
    expect(track()).toMatchObject({ name: 'Low', volumeDb: -6, instrument: { gmProgram: 33 } });
    expect(notes()).toEqual(['4:48', '5.5:66', '0:60', '0:60', '0:58']);
    expect(track().clips[0]!.notes[1]).toMatchObject({ durationTicks: 480, velocity: 127 });
    expect(notes(1)).toEqual(['0:36']);
    history.undo();
    expect(store.project.tracks).toEqual([]);
    expect(history.canUndo).toBe(false);
  });

  it('read the song, change notes and take some away', async () => {
    const { run, track, notes } = setup();
    await run("tw.addTrack('Tune').add([0, 1, 2, 3].map((start) => ({ start: start + 4, note: 60 + start, articulation: 'staccato' })))");
    const { output } = await run(`const tune = tw.track('tune')
console.log(tw.song.bars, tune.notes[1])
tune.change((n) => n.note !== 61 && { ...n, note: n.note + 12 })
tw.print(tune.notes.length)`);
    expect(output).toEqual(['2 {"articulation":"staccato","start":5,"length":1,"note":61,"velocity":100}', '3']);
    expect(notes()).toEqual(['4:72', '6:74', '7:75']);
    expect(track().clips[0]!.notes[0]!.articulation).toBe('staccato');
  });

  it('tell what is wrong at its line, and change nothing then', async () => {
    const { store, history, run, script } = setup();
    await expect(script('tw.print("a")\n\nnope()')).rejects.toMatchObject({
      code: 'scripting.failed',
      params: { line: 3, why: 'nope is not defined', output: ['a'] },
    });
    await expect(script("const t = tw.addTrack('x')\nt.add({ start: 0, note: 'h' })")).rejects.toMatchObject({ params: { line: 2 } });
    await expect(script("tw.addTrack('x', 'kazoo')")).rejects.toMatchObject({ params: { line: 1 } });
    // a command that fails half-way
    await expect(run("tw.addTrack('x')\ntw.tempo(9000)")).rejects.toMatchObject({
      code: 'scripting.failed',
      params: { line: 2, why: 'errors.project.invalidTempo' },
    });
    expect(store.project.tracks).toEqual([]);
    expect(history.canUndo).toBe(false);
  });

  it('reach only what one undo takes back', async () => {
    const { run } = setup();
    for (const command of ['project.new', 'project.delete', 'edit.undo', 'no.such']) {
      await expect(run(`tw.run('${command}', {})`)).rejects.toMatchObject({ params: { line: 1, why: 'errors.scripting.notAllowed' } });
    }
    await run("const id = tw.run('track.add', { kind: 'audio', name: 'A' })\ntw.run('track.set', { id, name: 'B' })");
    expect(useProjectStore().project.tracks[0]!.name).toBe('B');
  });

  it('do not trust what the sandbox sends', () => {
    expect(() => resultOf('{"steps":3}')).toThrow();
    expect(() => resultOf(' '.repeat(10_000_001))).toThrow('too much');
    expect(resultOf('{"steps":[],"output":[1]}')).toEqual({ steps: [], output: ['1'], play: false });
  });

  it('of the examples run', async () => {
    const { script, run, notes } = setup();
    // patterns are the live coding plugin's; its tempo must not win over the script's
    expect((await script(EXAMPLES.beat)).steps.map((s) => s.command)).toEqual(['project.setTempo', 'live-coding.add', 'project.setTempo']);
    expect((await run(EXAMPLES.arpeggio)).play).toBe(true);
    expect(notes().slice(0, 4)).toEqual(['0:69', '0.5:72', '1:76', '1.5:69']);
    await run(EXAMPLES.dice);
    expect((await run(EXAMPLES.human)).output[0]).toBe('Arpeggio 32 notes');
  });
});

describe('ideas', () => {
  const IN_KEY = { C: [0, 2, 4, 5, 7, 9, 11], Bbm: [10, 0, 1, 3, 5, 6, 8] };

  it('know keys and chords', async () => {
    const { store, script } = setup();
    const { output } = await script(`const names = (key) => [1, 2, 3, 4, 5, 6, 7].map((n) => tw.chordOf(key, n).name).join(' ')
tw.print(names('C')); tw.print(names('F#m')); tw.print(names('Eb'))
tw.print(tw.chordOf('G', 1).notes, tw.scale('C').slice(0, 4))
tw.print(tw.chords('Am', 5).map((c) => c.start + c.name).join(' '))`);
    expect(output).toEqual([
      'C Dm Em F G Am Bdim',
      'F#m G#dim A Bm C#m D E',
      'Eb Fm Gm Ab Bb Cm Ddim',
      '[67,71,74] [0,2,4,5]',
      '0Am 4Em 8F 12Dm 16Am',
    ]);
    store.project.chords = [
      { tick: 0, chord: 'C/G' },
      { tick: 960 * 6, chord: '' },
      { tick: 960 * 8, chord: 'D7' },
    ];
    expect((await script("tw.print(tw.chords('C', 4))")).output).toEqual([
      '[{"start":0,"length":6,"name":"C/G","notes":[60,64,67]},{"start":8,"length":8,"name":"D7","notes":[62,66,69,72]}]',
    ]);
    await expect(script("tw.scale('H')")).rejects.toMatchObject({ params: { line: 1 } });
  });

  it('are made with every setting, in the key and as long as asked for', async () => {
    for (const id of Object.keys(GENERATORS) as GeneratorId[]) {
      const { settings } = GENERATORS[id] as Generator;
      const ways = [
        usual(id),
        ...Object.entries(settings).flatMap(([setting, choices]) => choices.map((c) => ({ ...usual(id), [setting]: c }))),
      ];
      for (const values of ways) {
        for (const key of ['C', 'Bbm'] as const) {
          setActivePinia(createPinia());
          const { store, run, track } = setup();
          await run(scriptOf(id, 'It’s "mine"', key, values));
          expect(track().name).toBe('It’s "mine"');
          const all = track().clips.flatMap((c) => c.notes.map((n) => ({ ...n, tick: n.tick + c.startTick })));
          expect(all.length).toBeGreaterThan(2);
          if (id !== 'beat') {
            expect(all.filter((n) => !IN_KEY[key].includes(n.pitch % 12))).toEqual([]);
          }
          if ('bars' in values) {
            expect(Math.max(...all.map((n) => n.tick + n.durationTicks))).toBeLessThanOrEqual(Number(values.bars) * 3840 + 1);
          }
          if (id === 'chords') {
            expect(store.project.chords![0]!.chord).toBe(key);
            expect(store.project.keyMap[0]).toMatchObject(key === 'C' ? { tonic: 0, mode: 'major' } : { tonic: 10, mode: 'minor' });
          }
        }
      }
    }
  });

  it('follow the chords and the length of the song', async () => {
    const { store, run, track } = setup();
    store.project.meterMap = [{ bar: 0, numerator: 3, denominator: 4 }];
    await run(scriptOf('chords', 'Chords', 'C', { each: 2, sound: 'piano', bars: 6 }));
    const chords = store.project.chords!.length;
    for (const id of ['melody', 'arpeggio', 'beat'] as const) {
      await run(scriptOf(id, id, 'C', { ...usual(id), bars: 'song' }));
      expect(Math.max(...track(store.project.tracks.length - 1).clips.map((c) => c.startTick))).toBeGreaterThan(960 * 12);
    }
    expect(store.project.chords).toHaveLength(chords);
  });

  it('have a text for all there is, in both languages', () => {
    for (const { scripting } of [en, de]) {
      for (const [id, { settings }] of Object.entries<Generator>(GENERATORS)) {
        expect(scripting.ideas).toHaveProperty(`${id}.text`);
        for (const [setting, choices] of Object.entries(settings)) {
          expect(scripting.set).toHaveProperty(setting);
          choices.forEach((c) => setting !== 'bars' && expect(scripting.choice).toHaveProperty(`${setting}.${c}`));
        }
      }
    }
    expect(keyName(10, 'minor')).toBe('Bbm');
  });
});

describe('typing a script', () => {
  it('has colours and suggestions', () => {
    const line = "const a = tw.track('x') // hm";
    expect(
      paintScript(line)
        .map((p) => p.text)
        .join(''),
    ).toBe(line);
    expect(
      paintScript(line)
        .filter((p) => p.tone === 'name')
        .map((p) => p.text),
    ).toEqual(['const', 'tw.track']);
    expect(suggestScript('x(tw.tr')?.options.map((o) => o.text)).toEqual(['track', 'tracks']);
    expect(suggestScript('two.')).toBeUndefined();
  });
  it('has a text for everything, in both languages', () => {
    for (const { scripting } of [en, de]) {
      expect(Object.keys(scripting.help)).toEqual(expect.arrayContaining([...Object.keys(MEMBERS), ...Object.keys(OF_TRACK)]));
      expect(Object.keys(scripting.examples)).toEqual(['title', ...Object.keys(EXAMPLES)]);
    }
    expect(Object.keys(de.errors.scripting)).toEqual(Object.keys(en.errors.scripting));
  });
});
