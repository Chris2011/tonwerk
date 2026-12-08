import { describe, expect, it } from 'vitest';
import { judgeRun, type Played } from '@/plugins/builtin/play-along/engine/match';
import { targetsOf } from '@/plugins/builtin/play-along/engine/targets';
import { midiInput } from '@/plugins/builtin/play-along/pitchNotes';
import { heardLate } from '@/plugins/builtin/play-keys/keys';
import { createProject, createTrack } from '@/project/schema';
import { PPQ } from '@/project/types';

/** A MIDI input that plays what the test sends. */
function fakeMidi() {
  let listener: ((e: { type: 'on' | 'off'; note: number; velocity: number; time: number; deviceId: string }) => void) | undefined;
  return {
    connect: async () => [],
    onNote(fn: typeof listener) {
      listener = fn;
      return { dispose: () => (listener = undefined) };
    },
    send: (type: 'on' | 'off', note: number, time: number) =>
      listener?.({ type, note, velocity: type === 'on' ? 90 : 0, time, deviceId: 'k' }),
    listening: () => !!listener,
  };
}

const KEYS = { id: 'play-keys.midi', title: 'play-keys.midi', lanes: ['piano'] };

describe('play-keys', () => {
  it('takes the output latency the browser reports', () => {
    expect(heardLate({ outputLatency: 0.02, baseLatency: 0.005 })).toBe(20);
    expect(heardLate({ outputLatency: 0, baseLatency: 0.005 })).toBe(5);
  });

  it('reports pressed keys on the page clock less the latency, until stopped', async () => {
    const midi = fakeMidi();
    const played: Played[] = [];
    const session = await midiInput(midi, () => 20, KEYS).start((input) => played.push(input));
    midi.send('on', 60, 1020);
    midi.send('off', 60, 1300);
    expect(played).toEqual([{ kind: 'note', pitch: 60, time: 1000 }]);
    session.stop();
    expect(midi.listening()).toBe(false);
  });

  it('in the band mode it listens to its own device only', async () => {
    const midi = fakeMidi();
    const played: unknown[] = [];
    await midiInput(midi, () => 0, KEYS).start((input) => played.push(input), { source: 'drums' });
    midi.send('on', 36, 100); // from the keyboard 'k'
    expect(played).toEqual([]);
    await midiInput(midi, () => 0, KEYS).start((input) => played.push(input), { source: 'k' });
    midi.send('on', 60, 200);
    expect(played).toEqual([{ kind: 'note', pitch: 60, time: 200 }]);
  });

  it('end to end: a C major chord played key by key on MIDI is a hit for the engine', async () => {
    const project = createProject('Chord');
    const track = createTrack('instrument', 'Piano');
    if (track.kind === 'instrument') {
      track.clips = [
        {
          id: 'c',
          startTick: 0,
          lengthTicks: PPQ * 4,
          notes: [60, 64, 67].map((pitch) => ({ tick: PPQ, pitch, durationTicks: PPQ, velocity: 90 })),
        },
      ];
    }
    project.tracks = [track];
    const midi = fakeMidi();
    const played: Played[] = [];
    await midiInput(midi, () => 10, KEYS).start((input) => played.push(input));
    // the song started at page time 2000 ms: song time = page time − 2000 (the song clock's job in the view)
    [60, 64, 67].forEach((note, i) => midi.send('on', note, 2000 + 500 + 10 + i * 15));
    const songTime = played.map((p) => ({ ...p, time: p.time - 2000 }));
    expect(judgeRun(targetsOf(project, track.id), songTime, { difficulty: 'medium' }).outcomes).toEqual([
      { target: 0, result: 'hit', offset: 30, perfect: true },
    ]);
  });
});
