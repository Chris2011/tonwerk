import { describe, expect, it, vi } from 'vitest';
import { InstrumentRegistry, type InstrumentType } from '@/instruments/instruments';
import { notesIn } from '@/player/notes';
import { createTrack } from '@/project/schema';
import { timelineOf } from '@/project/timeline';
import { GM_DRUMS, PPQ, type InstrumentTrack } from '@/project/types';

const type = (id: string, drums = false): InstrumentType => ({ id, name: id, drums, create: vi.fn() });

describe('instruments', () => {
  it('plays a track on the instrument it names, else on one that fits', () => {
    const registry = new InstrumentRegistry();
    expect(registry.forTrack({ gmProgram: 0 })).toBeUndefined();
    const [synth, kit, organ] = [type('a.synth'), type('a.drums', true), type('a.organ')];
    const gone = registry.register(synth);
    registry.register(kit);
    registry.register(organ);
    expect(registry.forTrack({ instrumentId: 'a.organ' })).toBe(organ);
    expect(registry.forTrack({ gmProgram: 25 })).toBe(synth);
    expect(registry.forTrack({ instrumentId: GM_DRUMS })).toBe(kit);
    expect(registry.forTrack({ instrumentId: 'switched.off' })).toBe(synth);
    const piano = { ...type('a.piano'), programs: [0, 1] };
    const uke = { ...type('a.uke'), programs: [] };
    registry.register(piano);
    registry.register(uke);
    expect(registry.forTrack({ gmProgram: 1 })).toBe(piano);
    expect(registry.forTrack({ gmProgram: 48 })).toBe(synth);
    // a sound for any program, where no instrument names it
    const all = registry.registerPrograms((program) => type(`gm.${program}`));
    expect(registry.forTrack({ gmProgram: 48 })!.id).toBe('gm.48');
    expect(registry.forTrack({ gmProgram: 1 })).toBe(piano);
    expect(registry.list().some((t) => t.id.startsWith('gm.'))).toBe(false);
    all.dispose();
    expect(registry.forTrack({ gmProgram: 48 })).toBe(synth);
    gone.dispose();
    expect(registry.forTrack({ gmProgram: 25 })).toBe(organ);
  });
});

describe('notes of a track', () => {
  const timeline = timelineOf({ ppq: PPQ, tempoMap: [{ tick: 0, bpm: 120 }], meterMap: [{ bar: 0, numerator: 4, denominator: 4 }] });
  const track = {
    ...createTrack('instrument', 'Keys'),
    clips: [
      {
        id: 'c',
        startTick: PPQ * 4, // second 2
        lengthTicks: PPQ * 2,
        notes: [
          { tick: 0, durationTicks: PPQ, pitch: 60, velocity: 90 },
          { tick: PPQ, durationTicks: PPQ * 4, pitch: 64, velocity: 80 }, // longer than the clip
          { tick: PPQ * 2, durationTicks: PPQ, pitch: 67, velocity: 70 }, // past its end
        ],
      },
    ],
  } as InstrumentTrack;

  it('lie in the song where their clip is, cut off at its end', () => {
    expect(notesIn(track, timeline)).toEqual([
      { pitch: 60, velocity: 90, at: 2, duration: 0.5 },
      { pitch: 64, velocity: 80, at: 2.5, duration: 0.5 },
    ]);
  });

  it('are found by when they begin', () => {
    expect(notesIn(track, timeline, 2.25, 10).map((n) => n.pitch)).toEqual([64]);
    expect(notesIn(track, timeline, 0, 2)).toEqual([]);
  });
});
