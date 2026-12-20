import type { DeepReadonly } from 'vue';
import { paramsOf, type EffectParam, type EffectPreset } from '@/effects/effects';
import { chordAt } from '@/project/chords';
import type { Note, NoteEffectSlot, Project } from '@/project/types';
import { toDisposable, type Disposable } from '@/shared/events';

/** A knob of a note effect; with `options` a choice between a few values. */
export interface NoteEffectParam extends EffectParam {
  options?: readonly { value: number; /** i18n key. */ name: string }[];
}

/** What of the song an effect may go by. */
export interface NoteContext {
  key: { tonic: number; mode: 'major' | 'minor' };
  /** The chord of the song at a tick; empty for none. */
  chordAt(tick: number): string;
}

/** A kind of note effect a plugin offers: it changes the notes on their way to the instrument, never in the clip. */
export interface NoteEffectType {
  /** `<plugin>.<name>`, as slots name it. */
  id: string;
  /** i18n keys: its name, and what it does in a sentence. */
  name: string;
  hint: string;
  params: readonly NoteEffectParam[];
  presets: readonly EffectPreset[];
  /** It makes notes of its own from keys held down (an arpeggiator): played live it needs a clock. */
  repeats?: boolean;
  /** The notes it makes of these; ticks count from the start of the song. The same in, the same out. */
  apply(notes: readonly Note[], params: Readonly<Record<string, number>>, context: NoteContext): Note[];
}

/** Every note effect plugins offer. */
export class NoteEffectRegistry {
  private readonly types = new Map<string, NoteEffectType>();

  register(type: NoteEffectType): Disposable {
    this.types.set(type.id, type);
    return toDisposable(() => this.types.get(type.id) === type && this.types.delete(type.id));
  }

  list(): NoteEffectType[] {
    return [...this.types.values()];
  }

  /** What these slots do, one after the other; undefined when there is nothing to do (none, all off, or their plugin is). */
  chain(
    slots: DeepReadonly<NoteEffectSlot[]> | undefined,
    project: DeepReadonly<Pick<Project, 'keyMap' | 'chords'>>,
  ): { repeats: boolean; apply(notes: readonly Note[]): Note[] } | undefined {
    const steps = (slots ?? []).flatMap((slot) => {
      const type = slot.bypass ? undefined : this.types.get(slot.effect);
      return type ? [{ type, params: paramsOf(type, slot.params) }] : [];
    });
    if (!steps.length) {
      return undefined;
    }
    const context: NoteContext = {
      key: project.keyMap[0] ?? { tonic: 0, mode: 'major' },
      chordAt: (tick) => chordAt(project.chords ?? [], tick),
    };
    return {
      repeats: steps.some(({ type }) => type.repeats),
      apply: (notes) =>
        steps
          .reduce<readonly Note[]>((now, { type, params }) => type.apply(now, params, context), notes)
          .filter((n) => n.pitch >= 0 && n.pitch <= 127),
    };
  }
}
