import { runInNewContext } from 'node:vm';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import type { CommandInfo } from '@/plugin-api';
import { EXAMPLES } from '@/plugins/builtin/scripting/examples';
import de from '@/plugins/builtin/scripting/i18n/de.json';
import en from '@/plugins/builtin/scripting/i18n/en.json';
import { programOf, resultOf, type ScriptResult } from '@/plugins/builtin/scripting/sandbox';
import { dataOf } from '@/plugins/builtin/scripting/song';
import { takeSteps } from '@/plugins/builtin/scripting/steps';
import { MEMBERS, OF_TRACK, paintScript, suggestScript } from '@/plugins/builtin/scripting/typing';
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
