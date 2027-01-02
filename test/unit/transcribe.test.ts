import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';
import { CommandRegistry } from '@/commands/registry';
import { timelineOf, type PluginContext } from '@/plugin-api';
import { notationEditorPlugin } from '@/plugins/builtin/notation-editor';
import { registerTranscribe, type Written } from '@/plugins/builtin/transcribe/commands';
import type { Ear } from '@/plugins/builtin/transcribe/ear';
import { notesIn, type HowToHear } from '@/plugins/builtin/transcribe/notes';
import { HOP, joinFrames, KEPT, KEYS, LOWEST, loudnessOf, PIECE, piecesOf, RATE, type Activity } from '@/plugins/builtin/transcribe/pieces';
import { clipOf } from '@/plugins/builtin/transcribe/write';
import { registerClipCommands } from '@/project/clipCommands';
import { registerProjectCommands } from '@/project/projectCommands';
import { createProjectRepo } from '@/project/projectRepo';
import { createProjectSession } from '@/project/projectSession';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { registerTabCommands } from '@/project/tabCommands';
import { TonwerkDb } from '@/shared/storage/db';

const Q = 960 as const;
const BAR = 4 * Q;
const HOW: HowToHear = { sensitivity: 0.5, shortestMs: 60, low: 21, high: 108, single: false };
const second = (s: number) => Math.round((s * RATE) / HOP);

/** What the model would say of these notes: [start, end, pitch, how clearly]. */
function activityOf(notes: [number, number, number, number?][], seconds = 5): Activity {
  const frames = second(seconds);
  const activity = {
    frames,
    sounding: new Float32Array(frames * KEYS),
    begun: new Float32Array(frames * KEYS),
    loud: new Float32Array(frames).fill(0.1),
  };
  for (const [start, end, pitch, level = 0.8] of notes) {
    activity.begun[second(start) * KEYS + pitch - LOWEST] = 0.9;
    for (let f = second(start); f < second(end); f++) {
      activity.sounding[f * KEYS + pitch - LOWEST] = level;
    }
  }
  return activity;
}
const pitchesAt = (heard: ReturnType<typeof notesIn>) => heard.map((n) => `${n.start.toFixed(1)}-${n.end.toFixed(1)}:${n.pitch}`);

describe('a sound in pieces', () => {
  it('hears every frame once, and nothing twice', () => {
    const samples = Float32Array.from({ length: 3 * KEPT * HOP + 1000 }, (_, i) => i + 1);
    const pieces = piecesOf(samples);
    expect(pieces).toHaveLength(4);
    expect(pieces.every((p) => p.length === PIECE)).toBe(true);
    // the model's answer stood in for by the first sample of each frame
    const answers = pieces.map((p) => Float32Array.from({ length: 172 * KEYS }, (_, i) => p[Math.floor(i / KEYS) * HOP] ?? 0));
    const frames = Math.ceil(samples.length / HOP);
    const all = joinFrames(answers, frames);
    expect(Array.from({ length: frames }, (_, f) => all[f * KEYS])).toEqual(Array.from({ length: frames }, (_, f) => f * HOP + 1));
  });

  it('measures how loud it is', () => {
    const loud = loudnessOf(
      Float32Array.from({ length: 2 * HOP }, (_, i) => (i < HOP ? 0.5 : 0)),
      3,
    );
    expect([...loud]).toEqual([0.5, 0, 0]);
  });
});

describe('notes in what the model heard', () => {
  it('finds them in order, and ends a note where its key is struck again', () => {
    const heard = notesIn(
      activityOf([
        [0.5, 2, 60],
        [1, 2, 60],
        [0.5, 1.5, 64],
      ]),
      HOW,
    );
    expect(pitchesAt(heard)).toEqual(['0.5-1.0:60', '0.5-1.5:64', '1.0-2.0:60']);
  });

  it('leaves out overtones, blips, what the instrument does not have, and the noise of silence', () => {
    const played = activityOf([
      [0.5, 1.5, 48],
      [0.5, 1, 60, 0.4],
      [0.5, 1, 67, 0.4],
      [2, 2.03, 62],
      [2, 3, 30],
      [4, 4.5, 62],
    ]);
    played.loud.fill(0.0001, second(3.9));
    expect(pitchesAt(notesIn(played, { ...HOW, low: 40 }))).toEqual(['0.5-1.5:48']);
    // an octave as clear as its lower note was played
    expect(
      notesIn(
        activityOf([
          [1, 2, 48],
          [1, 2, 60],
        ]),
        HOW,
      ),
    ).toHaveLength(2);
  });

  it('writes more when it is to hear more', () => {
    const quiet = activityOf([[1, 2, 60, 0.32]]);
    expect([0, 0.5, 1].map((sensitivity) => notesIn(quiet, { ...HOW, sensitivity }).length)).toEqual([0, 1, 1]);
  });

  it('keeps one note at a time for a voice or a bass', () => {
    const heard = notesIn(
      activityOf([
        [0.5, 2, 45],
        [0.5, 1, 50, 0.5],
        [1.5, 2.5, 47],
      ]),
      { ...HOW, single: true },
    );
    expect(pitchesAt(heard)).toEqual(['0.5-1.5:45', '1.5-2.5:47']);
  });
});

describe('a clip of what was heard', () => {
  const timeline = timelineOf({ ppq: Q, tempoMap: [{ tick: 0, bpm: 120 }], meterMap: [{ bar: 0, numerator: 4, denominator: 4 }] });
  const heard = [
    { start: 2.01, end: 2.49, pitch: 60, level: 0.5 },
    { start: 2.52, end: 2.53, pitch: 62, level: 1 },
  ];
  it('is whole bars, its notes on sixteenths or as they were played', () => {
    const clip = clipOf(heard, 0, timeline, Q / 4)!;
    expect([clip.startTick, clip.lengthTicks]).toEqual([BAR, BAR]);
    expect(clip.notes.map((n) => [n.tick, n.durationTicks])).toEqual([
      [0, Q],
      [Q, Q / 4],
    ]);
    expect(clipOf(heard, 0, timeline)!.notes.map((n) => n.tick)).toEqual([19, 998]);
    expect(clipOf([], 0, timeline)).toBeUndefined();
  });
});

describe('notes written from a recording', () => {
  beforeEach(() => setActivePinia(createPinia()));
  let dbNumber = 0;
  async function setup(notes: [number, number, number, number?][]) {
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
    const info = async () => ({ sampleRate: 48_000, frames: 480_000, channels: 1 });
    const last = { get: async () => undefined, set: async () => {} };
    const repo = createProjectRepo(new TonwerkDb(`test-transcribe-${dbNumber++}`));
    registerProjectCommands(
      commands,
      store,
      history,
      createProjectSession(store, history, repo, last, async () => () => {}),
    );
    registerClipCommands(commands, store, info);
    registerTabCommands(commands, store);
    const nothing = () => undefined;
    const ctx = {
      commands,
      project: { get: () => store.project },
      i18n: { t: (key: string) => key.split('.').at(-1)!, registerMessages: nothing },
      ui: { registerRoute: nothing, registerHomeTile: nothing, registerHomeStart: nothing, toast: nothing },
      glossary: { registerTerm: nothing },
      services: { get: (id: string) => ({ audio: { store: { info, read: async () => [new Float32Array(1)] } } })[id] },
    } as unknown as PluginContext;
    void notationEditorPlugin.activate(ctx);
    const hear = vi.fn(async () => activityOf(notes));
    registerTranscribe(ctx, { progress: shallowRef(), hear, stop: nothing } satisfies Ear);
    const run = async <R>(id: string, params?: unknown) => {
      const result = await commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    };
    const trackId = await run<string>('track.add', { kind: 'audio', name: 'Riff' });
    const clipId = await run<string>('clip.add', { trackId, sourceId: 's', startTick: BAR, offsetSamples: 0, lengthSamples: 240_000 });
    return { store, history, hear, run, clipId };
  }

  it('gives a guitar a tab beside the recording, in one undo step', async () => {
    const { store, history, run, clipId } = await setup([
      [0, 1, 40],
      [0.5, 1, 52, 0.7],
      [1, 2, 64],
    ]);
    const done = await run<Written>('transcribe.clip', { clipId });
    expect(done).toMatchObject({ notes: 3, left: 0, steady: true });
    const track = store.project.tracks[1]!;
    expect(track).toMatchObject({ id: done.trackId, kind: 'instrument', instrument: { gmProgram: 25 } });
    const clip = track.kind === 'instrument' ? track.clips[0]! : undefined;
    expect(clip).toMatchObject({ id: done.clipId, startTick: BAR, tab: { instrument: 'guitar' } });
    expect(clip?.notes.map((n) => [n.tick, n.pitch])).toEqual([
      [0, 40],
      [Q, 52],
      [2 * Q, 64],
    ]);
    await history.undo();
    expect(store.project.tracks).toHaveLength(1);
  });

  it('writes again in place of what it wrote, without listening again', async () => {
    const { store, hear, run, clipId } = await setup([
      [0, 1, 60],
      [1, 2, 64],
    ]);
    const first = await run<Written>('transcribe.clip', { clipId });
    const again = await run<Written>('transcribe.clip', { clipId, instrument: 'piano', instead: first.trackId });
    expect(hear).toHaveBeenCalledTimes(1);
    expect(store.project.tracks.map((t) => t.id)).toEqual([expect.any(String), again.trackId]);
    expect(store.project.tracks[1]).toMatchObject({ instrument: { gmProgram: 0 } });
  });

  it('says what it cannot do, and leaves the song alone', async () => {
    const { store, run, clipId } = await setup([]);
    await expect(run('transcribe.clip', { clipId })).rejects.toMatchObject({ code: 'transcribe.nothing' });
    await expect(run('transcribe.clip', { clipId: 'x' })).rejects.toMatchObject({ code: 'clip.notFound' });
    await expect(run('transcribe.clip', { clipId, instrument: 'tuba' })).rejects.toMatchObject({ code: 'transcribe.invalid' });
    expect(store.project.tracks).toHaveLength(1);
  });
});
