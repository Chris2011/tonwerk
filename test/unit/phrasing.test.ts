import { describe, expect, it } from 'vitest';
import { phrased } from '@/player/phrasing';
import type { Articulation, Note } from '@/project/types';

const note = (tick: number, pitch: number, articulation?: Articulation, durationTicks = 960): Note => ({
  tick,
  durationTicks,
  pitch,
  velocity: 90,
  ...(articulation && { articulation }),
});

describe('how notes are played', () => {
  it('staccato is half as long, pizzicato is plucked, the others stay as they are', () => {
    const plain = [note(0, 60), note(960, 62)];
    expect(phrased(plain)).toEqual(plain);
    const [short, plucked] = phrased([note(0, 60, 'staccato'), note(960, 62, 'pizzicato')]);
    expect(short).toMatchObject({ durationTicks: 480 });
    expect(short!.how).toBeUndefined();
    expect(plucked).toMatchObject({ durationTicks: 960, how: 'plucked' });
  });

  it('legato lasts into the next note, which begins without a stroke; the last of a slur ends as written', () => {
    const [first, second, third] = phrased([note(0, 60, 'legato'), note(960, 62, 'legato', 900), note(1920, 64)]);
    expect([first!.durationTicks, second!.durationTicks, third!.durationTicks]).toEqual([1020, 1020, 960]);
    expect([first!.how, second!.how, third!.how]).toEqual([undefined, 'bound', 'bound']);
  });

  it('a melody is bound to its own next note, not to what else begins or goes on', () => {
    const played = phrased([note(0, 72, 'legato'), note(480, 48), note(960, 74), note(960, 50)]);
    expect(played.map((n) => n.how)).toEqual([undefined, undefined, 'bound', undefined]);
  });

  it('nothing is bound over a rest, a leap or to the same pitch again', () => {
    expect(phrased([note(0, 60, 'legato'), note(1920, 62)]).some((n) => n.how)).toBe(false);
    expect(phrased([note(0, 60, 'legato'), note(960, 80)]).some((n) => n.how)).toBe(false);
    expect(phrased([note(0, 60, 'legato'), note(960, 60)])[0]!.durationTicks).toBe(960);
  });
});
