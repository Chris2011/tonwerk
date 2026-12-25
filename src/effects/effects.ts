import { toDisposable, type Disposable } from '@/shared/events';

/** A knob of an effect. */
export interface EffectParam {
  id: string;
  /** i18n key. */
  name: string;
  min: number;
  max: number;
  step?: number;
  default: number;
  unit?: 'dB' | 'Hz' | 'ms' | 's' | '%' | ':1';
  /** It can follow a line of automation (default true): false for a knob that has no audio parameter behind it. */
  automatable?: boolean;
}

/** Settings of an effect with a name in plain words – what simple mode offers instead of knobs. */
export interface EffectPreset {
  id: string;
  /** i18n key. */
  name: string;
  params: Readonly<Record<string, number>>;
}

/** One effect in a slot of a channel: sound goes in at `input` and out at `output`. */
export interface Effect {
  input: AudioNode;
  output: AudioNode;
  /** Where the sound of the track that drives it comes in (sidechain), for an effect that listens to one. */
  key?: AudioNode;
  /**
   * Once it has loaded and what was sent to it has arrived, for one that takes time: awaited before the song plays and
   * twice in an export – after it is made, and before it renders. Rejects when it cannot be loaded.
   */
  ready?(): Promise<void>;
  /** Every knob, already within its range – but those in `automated` are left alone: a line of automation moves them. `state`: as in `create`. */
  set(params: Readonly<Record<string, number>>, automated?: ReadonlySet<string>, state?: string): void;
  /** What moves when a knob turns – the audio parameters and how its value becomes theirs –, for automation. */
  params?(id: string): readonly AutomatedParam[];
  dispose(): void;
}

/** An audio parameter a knob moves, and how the knob's value becomes the parameter's (ms → s, dB → gain …). */
export interface AutomatedParam {
  param: Pick<AudioParam, 'setValueAtTime' | 'linearRampToValueAtTime' | 'cancelScheduledValues'>;
  scale(value: number): number;
}

/** A kind of effect a plugin offers, e.g. a reverb. */
export interface EffectType {
  /** `<plugin>.<name>`, as slots name it (`EffectSlot.effect`). */
  id: string;
  /** i18n key. */
  name: string;
  params: readonly EffectParam[];
  presets: readonly EffectPreset[];
  /** It listens to another track (sidechain): i18n key of what choosing that track means, e.g. “Quieter when … plays”. */
  key?: string;
  /** Id of a command that opens its own settings, with `{ trackId, insertId }` – for an effect that brings a window. */
  settings?: string;
  /** How long it rings on after the sound stopped (seconds) – an export lasts that much longer. */
  tail?(params: Readonly<Record<string, number>>): number;
  /** What must be loaded into a context before it plays there (a worklet): awaited before an export. */
  prepare?(ctx: BaseAudioContext): Promise<void>;
  /**
   * Makes one in this context – the app's, or an offline one for export (ADR-007). `state`: what it keeps beside its
   * knobs (`EffectSlot.state`), which only it understands.
   */
  create(ctx: BaseAudioContext, params: Readonly<Record<string, number>>, state?: string): Effect;
}

/** An effect's knobs: the given ones within their ranges, the others at their defaults. */
export function paramsOf(type: Pick<EffectType, 'params'>, given: Readonly<Record<string, number>> = {}): Record<string, number> {
  return Object.fromEntries(
    type.params.map((p) => {
      const value = Number(given[p.id]);
      return [p.id, Number.isFinite(value) ? Math.min(p.max, Math.max(p.min, value)) : p.default];
    }),
  );
}

/** Every effect plugins offer. */
export class EffectRegistry {
  private readonly types = new Map<string, EffectType>();

  register(type: EffectType): Disposable {
    this.types.set(type.id, type);
    return toDisposable(() => this.types.get(type.id) === type && this.types.delete(type.id));
  }

  get(id: string): EffectType | undefined {
    return this.types.get(id);
  }

  list(): EffectType[] {
    return [...this.types.values()];
  }

  /** How long the longest of these slots rings on (seconds). */
  tail(slots: Iterable<{ effect: string; bypass: boolean; params: Readonly<Record<string, number>> }>): number {
    let longest = 0;
    for (const { effect, bypass, params } of slots) {
      const type = this.types.get(effect);
      if (type?.tail && !bypass) {
        longest = Math.max(longest, type.tail(paramsOf(type, params)));
      }
    }
    return longest;
  }

  /** Loads what these effects need into a context (before an export renders). */
  async prepare(ctx: BaseAudioContext, ids: Iterable<string>): Promise<void> {
    await Promise.all([...new Set(ids)].map((id) => this.types.get(id)?.prepare?.(ctx)));
  }
}
