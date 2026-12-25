import type { Preset, Region, SoundFont } from './readSoundFont';
import { wholeOgg } from './wholeOgg';

const within = ([low, high]: readonly [number, number], value: number) => low <= value && value <= high;

/**
 * One sound of a SoundFont with its decoded samples, shared by every track that plays it.
 * shortcut: what was decoded stays in memory until the app is closed; let go of it once people use many big fonts.
 */
export class PresetSound {
  private regions?: Region[];
  private font?: SoundFont;
  private readonly loading = new Map<number, Promise<AudioBuffer>>();
  private readonly buffers = new Map<number, AudioBuffer>();

  constructor(
    private readonly open: () => Promise<SoundFont>,
    private readonly preset: Pick<Preset, 'bank' | 'program'>,
  ) {}

  /** What a note plays; undefined while something of it is not loaded yet. */
  parts(pitch: number, velocity: number): { region: Region; buffer: AudioBuffer }[] | undefined {
    const regions = this.regions?.filter((r) => within(r.keys, pitch) && within(r.velocities, velocity));
    return regions?.every((r) => this.buffers.has(r.sample))
      ? regions.map((region) => ({ region: this.font!.placed?.(region) ?? region, buffer: this.buffers.get(region.sample)! }))
      : undefined;
  }

  /** Loads the samples of these pitches, or of all (of a very large font none ahead). */
  async load(ctx: BaseAudioContext, pitches?: Iterable<number>): Promise<void> {
    this.font ??= await this.open();
    this.regions ??= this.font.regions(this.preset);
    const wanted = pitches ? [...pitches] : this.font.ahead === false ? [] : undefined;
    const regions = this.regions.filter((r) => !wanted || wanted.some((pitch) => within(r.keys, pitch)));
    await Promise.all([...new Set(regions.map((r) => r.sample))].map((index) => this.decoded(ctx, index)));
  }

  private decoded(ctx: BaseAudioContext, index: number): Promise<AudioBuffer> {
    const loading = this.loading.get(index) ?? this.decode(ctx, index);
    this.loading.set(index, loading);
    // another try next time
    loading.then(
      (buffer) => this.buffers.set(index, buffer),
      () => this.loading.delete(index),
    );
    return loading;
  }

  private async decode(ctx: BaseAudioContext, index: number): Promise<AudioBuffer> {
    const sample = this.font!.sample(index);
    const data = await sample.data();
    if (sample.packed) {
      return ctx.decodeAudioData(wholeOgg(data));
    }
    const pcm = new Int16Array(data);
    // browsers take 8 kHz and up; a slower sample would be played that much too fast
    const buffer = ctx.createBuffer(1, Math.max(1, pcm.length), Math.max(8000, sample.sampleRate));
    buffer.copyToChannel(
      Float32Array.from(pcm, (v) => v / 32_768),
      0,
    );
    return buffer;
  }
}
