import { GM_DRUMS, type InstrumentRef } from '@/project/types';
import { toDisposable, type Disposable } from '@/shared/events';

/** A note to play, on the clock of the context the instrument was made in (seconds). */
export interface NoteToPlay {
  /** MIDI note number; on a drum kit the drum (General MIDI: 36 bass drum, 38 snare …). */
  pitch: number;
  /** 1 … 127. */
  velocity: number;
  time: number;
  duration: number;
}

/** One instrument of a track: plays notes into the node it was made for. */
export interface Instrument {
  play(note: NoteToPlay): void;
  /** A note held until let go of – played live, from a keyboard. Gives back how to let go of it (from `at` on). */
  hold(note: Omit<NoteToPlay, 'duration'>): (at: number) => void;
  /** Quiet from `at` on: what sounds then stops, what would begin later does not. */
  silence(at: number): void;
  dispose(): void;
}

/** A kind of instrument a plugin offers, e.g. a synthesizer. */
export interface InstrumentType {
  /** `<plugin>.<name>`, as tracks name it (`InstrumentRef.instrumentId`). */
  id: string;
  /** i18n key. */
  name: string;
  /** A drum kit: General MIDI drums by note number. */
  drums?: boolean;
  /** Makes one in this context, sounding into `out` – the app's, or an offline one for export (ADR-007). */
  create(ctx: BaseAudioContext, out: AudioNode, params?: Readonly<Record<string, number>>): Instrument;
}

/** Every instrument plugins offer, and which one plays a track. */
export class InstrumentRegistry {
  private readonly types = new Map<string, InstrumentType>();

  register(type: InstrumentType): Disposable {
    this.types.set(type.id, type);
    return toDisposable(() => this.types.get(type.id) === type && this.types.delete(type.id));
  }

  list(): InstrumentType[] {
    return [...this.types.values()];
  }

  /**
   * The instrument for a track: the one it names; else – a General MIDI program from an imported file, or one that is
   * switched off – the first drum kit for drums and the first other instrument for the rest. Undefined when there is none.
   */
  forTrack(ref: InstrumentRef): InstrumentType | undefined {
    const named = 'instrumentId' in ref ? this.types.get(ref.instrumentId) : undefined;
    const drums = 'instrumentId' in ref && ref.instrumentId === GM_DRUMS;
    return named ?? this.list().find((t) => !!t.drums === drums);
  }
}
