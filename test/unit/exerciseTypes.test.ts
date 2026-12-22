import { describe, expect, it } from 'vitest';
import guitarPath from '@/plugins/builtin/learn-guitar/path.json';
import { judgeTaps } from '@/plugins/builtin/learn-path/rhythm';
import { letterOf, staffNote } from '@/plugins/builtin/learn-path/staff';
import { useAttempt } from '@/plugins/builtin/learn-path/useAttempt';
import { noteHint } from '@/plugins/builtin/learn-path/useNoteHint';
import { SteadyNotes } from '@/plugins/builtin/learn-path/usePlayedNotes';
import { WaitMode } from '@/plugins/builtin/learn-path/waitMode';
import pianoPath from '@/plugins/builtin/learn-piano/path.json';
import voicePath from '@/plugins/builtin/learn-voice/path.json';

describe('staff', () => {
  it('puts notes on lines and spaces from the bottom line, with ledger lines outside the staff', () => {
    expect(staffNote(64, 'treble')).toEqual({
      position: 0,
      sharp: false,
      ledgers: [],
    }); // E4, bottom line
    expect(staffNote(67, 'treble').position).toBe(2); // G4, second line
    expect(staffNote(77, 'treble').position).toBe(8); // F5, top line
    expect(staffNote(60, 'treble')).toEqual({
      position: -2,
      sharp: false,
      ledgers: [-2],
    }); // middle C
    expect(staffNote(81, 'treble').ledgers).toEqual([10]); // A5
    expect(staffNote(43, 'bass').position).toBe(0); // G2, bottom line of the bass clef
    expect(staffNote(60, 'bass').ledgers).toEqual([10]); // middle C above the bass staff
    expect(staffNote(66, 'treble')).toMatchObject({ position: 1, sharp: true }); // F#4 on the F space
  });

  it('names notes by letter', () => {
    expect([60, 62, 64, 65, 67, 69, 71].map(letterOf).join('')).toBe('CDEFGAB');
    expect(letterOf(61)).toBe('C');
  });
});

describe('notes heard from the microphone', () => {
  it('reports a note once it holds, once per note; a stray estimate does not repeat it, silence does', () => {
    const steady = new SteadyNotes(3);
    const heard = [60, 60, 60, 60, 62, 60, 60, 60, null, 60, 60, 60].map((m) => steady.push(m));
    expect(heard).toEqual([null, null, 60, null, null, null, null, null, null, null, null, 60]);
  });
});

describe('rhythm', () => {
  it('counts each tap for one note, within the tolerance; extra taps spoil it', () => {
    expect(judgeTaps([1, 2, 3], [1.05, 1.98, 3.1])).toEqual({
      hits: [true, true, true],
      extra: 0,
      correct: true,
    });
    expect(judgeTaps([1, 2, 3], [1.05, 2.3, 3]).hits).toEqual([true, false, true]);
    expect(judgeTaps([1, 2], [1, 1.02, 2]).correct).toBe(false); // a double tap
    expect(judgeTaps([1, 1.1], [1.05]).hits).toEqual([true, false]); // one tap cannot serve two notes
  });
});

describe('attempts', () => {
  it('reports every try until the right one, then stays right', () => {
    const reported: boolean[] = [];
    const { state, attempt } = useAttempt((e) => reported.push(e.correct));
    attempt('C4', false);
    expect(state.value).toBe('wrong');
    attempt('C4', true);
    attempt('C4', false); // after it was solved: ignored
    expect(state.value).toBe('right');
    expect(reported).toEqual([false, true]);
  });
});

describe('help after a wrong note', () => {
  it('says which way to go, then names the note', () => {
    expect(noteHint(62, 64, 1)).toBe('higher');
    expect(noteHint(67, 64, 1)).toBe('lower');
    expect(noteHint(72, 60, 1)).toBe('octaveLower');
    expect(noteHint(48, 60, 1)).toBe('octaveHigher');
    expect(noteHint(62, 64, 2)).toBe('answer');
  });

  it('takes the shorter way for a voice, whatever the octave', () => {
    expect(noteHint(50, 64, 1, true)).toBe('higher'); // D3 for an E
    expect(noteHint(47, 60, 1, true)).toBe('higher'); // B2 for a C
    expect(noteHint(49, 60, 1, true)).toBe('lower'); // C#3 for a C
  });
});

describe('the written units', () => {
  it.each([
    ['piano', pianoPath],
    ['guitar', guitarPath],
    ['voice', voicePath],
  ])('the %s path shows every note before it asks for it', (_name, path) => {
    for (const unit of path.units) {
      const met = new Set<string>();
      for (const exercise of unit.exercises as {
        type: string;
        note?: string;
        notes?: string[];
        captions?: string[];
      }[]) {
        if (exercise.type === 'meet-notes') {
          exercise.notes!.forEach((note) => met.add(note));
          expect(exercise.captions?.length ?? exercise.notes!.length).toBe(exercise.notes!.length);
        } else {
          for (const note of exercise.note ? [exercise.note] : (exercise.notes ?? [])) {
            expect(met.has(note), note).toBe(true);
          }
        }
      }
    }
  });
});

describe('wait mode', () => {
  it('moves on only with the right note and counts each note once, at its first try', () => {
    const wait = new WaitMode([64, 64, 65]);
    expect(wait.play(64)).toEqual({ index: 0, correct: true });
    expect(wait.play(62)).toEqual({ index: 1, correct: false }); // a slip …
    expect(wait.play(60)).toBeNull(); // … more slips on the same note do not count again
    expect(wait.target).toBe(64);
    expect(wait.play(64)).toBeNull(); // the right note, after a slip: moves on, no second report
    expect(wait.play(65)).toEqual({ index: 2, correct: true });
    expect(wait.done).toBe(true);
    expect(wait.play(65)).toBeNull();
  });

  it('writes guitar notes an octave above how they sound', () => {
    expect(staffNote(52, 'guitar').position).toBe(0); // E3 sounds, written E4 on the bottom line
    expect(staffNote(40, 'guitar').ledgers).toEqual([-2, -4, -6]); // open low E string, written below the staff
  });
});
