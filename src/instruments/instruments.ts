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
  /**
   * `bound`: goes on from the note before without a new stroke; `plucked`: with a finger, on strings that are bowed
   * else. An instrument that knows no difference plays it like any other.
   */
  how?: 'bound' | 'plucked';
}

/** One instrument of a track: plays notes into the node it was made for. */
export interface Instrument {
  play(note: NoteToPlay): void;
  /** A note held until let go of – played live, from a keyboard. Gives back how to let go of it (from `at` on). */
  hold(note: Omit<NoteToPlay, 'duration'>): (at: number) => void;
  /** Quiet from `at` on: what sounds then stops, what would begin later does not. */
  silence(at: number): void;
  /**
   * Once it has loaded and what was sent to it has arrived, for one that takes time: awaited before the song plays and
   * twice in an export – after it is made, and before it renders. Rejects when it cannot be loaded.
   */
  ready?(): Promise<void>;
  /** What it keeps (`InstrumentRef.state`) changed: takes it over, instead of being made anew. */
  restore?(state: string | undefined): void;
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
  /** The General MIDI programs (0 … 127) of imported files it plays; a type without them plays any. */
  programs?: readonly number[];
  /** Id of a command that opens its own settings, with `{ trackId }` – for an instrument that brings a window. */
  settings?: string;
  /** Loads what it needs for these pitches: awaited before the song plays and before an export. */
  prepare?(ctx: BaseAudioContext, pitches: Iterable<number>): Promise<void>;
  /**
   * Makes one in this context, sounding into `out` – the app's, or an offline one for export (ADR-007). `state`: what it
   * keeps beside its knobs, which only it understands.
   */
  create(ctx: BaseAudioContext, out: AudioNode, params?: Readonly<Record<string, number>>, state?: string): Instrument;
}

/** Every instrument plugins offer, and which one plays a track. */
export class InstrumentRegistry {
  private readonly types = new Map<string, InstrumentType>();
  private readonly generalMidi = new Set<(program: number) => InstrumentType>();

  register(type: InstrumentType): Disposable {
    this.types.set(type.id, type);
    return toDisposable(() => this.types.get(type.id) === type && this.types.delete(type.id));
  }

  /**
   * Sounds for all General MIDI programs, asked for one by one (the same program, the same type): for imported files,
   * where no instrument names the program. They are not in the list to choose from.
   */
  registerPrograms(typeOf: (program: number) => InstrumentType): Disposable {
    this.generalMidi.add(typeOf);
    return toDisposable(() => this.generalMidi.delete(typeOf));
  }

  list(): InstrumentType[] {
    return [...this.types.values()];
  }

  /**
   * The instrument for a track: the one it names, or the one for its General MIDI program (imported files); else – or
   * when that is switched off – the first drum kit for drums and for the rest the first other instrument, rather one
   * that is for any program. Undefined when there is none.
   */
  forTrack(ref: InstrumentRef): InstrumentType | undefined {
    const named = 'instrumentId' in ref ? this.types.get(ref.instrumentId) : this.forProgram(ref.gmProgram);
    const drums = 'instrumentId' in ref && ref.instrumentId === GM_DRUMS;
    const fits = this.list().filter((t) => !!t.drums === drums);
    return named ?? fits.find((t) => !t.programs) ?? fits[0];
  }

  private forProgram(program: number): InstrumentType | undefined {
    const [typeOf] = this.generalMidi;
    return this.list().find((t) => t.programs?.includes(program)) ?? typeOf?.(program);
  }
}
