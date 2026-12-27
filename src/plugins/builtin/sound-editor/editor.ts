import { computed, shallowRef } from 'vue';
import { AppError, persisted, type Disposable, type PluginContext } from '@/plugin-api';
import { changed, type Change, type NoiseSample } from './change';
import { lengthOf, readPieces, replace, slice, zeroCrossing, type EditedSound } from './pieces';
import { createPlayback } from './playback';

/** What is marked, in frames; from = to: only a place. */
export interface Marked {
  from: number;
  to: number;
}
export const EDITS = ['delete', 'keep', 'silence', 'copy', 'paste', 'undo', 'redo'] as const;
export type Edit = (typeof EDITS)[number];
export type Editor = ReturnType<typeof createEditor>;

interface Step {
  sound: EditedSound | null;
  marked: Marked;
}

/** How far a cut may move to a zero crossing (seconds): a whole wave of the lowest note of a bass. */
const NEAR = 0.025;
/** A fade with nothing marked: this long (seconds), at the beginning or the end of the sound. */
const FADE = 2;
/** Samples read and written at a time, when the sound becomes one recording (seconds). */
const CHUNK = 10;
const NOTHING: Marked = { from: 0, to: 0 };

/** The one sound of the sound editor, its undo steps, and what is copied. */
export function createEditor(ctx: PluginContext) {
  const audio = ctx.services.get('audio');
  const input = ctx.services.get('input');
  const { store, files, engine } = audio;
  const playback = createPlayback(audio);

  // kept with its recordings' names, which keeps those from being cleared
  const sound = persisted<EditedSound | null>(ctx.storage, 'sound', null);
  /** Cuts move a little to where the sound crosses zero, so that nothing clicks. */
  const smooth = persisted(ctx.storage, 'smooth', true);
  const marked = shallowRef(NOTHING);
  const past = shallowRef<Step[]>([]);
  const future = shallowRef<Step[]>([]);
  const copied = shallowRef<Pick<EditedSound, 'sampleRate' | 'channels' | 'pieces'>>();
  /** Pro mode: a stretch that is only noise, to know it by. */
  const noise = shallowRef<Pick<EditedSound, 'sampleRate' | 'channels' | 'pieces'>>();
  const state = shallowRef<'idle' | 'reading' | 'recording' | 'working' | 'saving'>('idle');
  const length = computed(() => lengthOf(sound.value?.pieces ?? []));

  const loaded = sound.loaded.then(async () => {
    const ids = new Set(sound.value?.pieces.flatMap((p) => p.sourceId ?? []));
    const there = await Promise.all([...ids].map((id) => store.info(id).catch(() => undefined)));
    if (there.includes(undefined)) {
      sound.value = null;
    }
  });

  function change(next: EditedSound | null, then: Marked): void {
    playback.stop();
    // the first sound is no step: undone, the page would be empty
    past.value = sound.value ? [...past.value, { sound: sound.value, marked: marked.value }] : [];
    future.value = [];
    sound.value = next;
    marked.value = then;
  }
  function step(back: typeof past, forth: typeof past): void {
    const to = back.value.at(-1);
    if (to) {
      playback.stop();
      forth.value = [...forth.value, { sound: sound.value, marked: marked.value }];
      back.value = back.value.slice(0, -1);
      sound.value = to.sound;
      marked.value = to.marked;
    }
  }
  function mark(from: number, to = from): void {
    const inside = (v: number) => Math.round(Math.min(length.value, Math.max(0, v)));
    marked.value = { from: inside(Math.min(from, to)), to: inside(Math.max(from, to)) };
  }

  async function crossing(at: number): Promise<number> {
    const { pieces, channels, sampleRate } = sound.value!;
    if (at <= 0 || at >= length.value) {
      return at;
    }
    const near = Math.round(NEAR * sampleRate);
    const start = Math.max(0, at - near);
    const samples = await readPieces(pieces, channels, start, Math.min(length.value, at + near) - start, store.read);
    return start + zeroCrossing(samples, at - start);
  }
  /** Where to cut for what is marked. */
  async function cuts({ from, to }: Marked): Promise<Marked> {
    if (!smooth.value) {
      return { from, to };
    }
    const near = { from: await crossing(from), to: from === to ? 0 : await crossing(to) };
    if (from === to) {
      return { from: near.from, to: near.from };
    }
    // so little marked that both ends meet: as it is
    return near.to > near.from ? near : { from, to };
  }

  const can: Record<Edit, () => boolean> = {
    delete: () => marked.value.to > marked.value.from,
    keep: () => can.delete(),
    silence: () => can.delete(),
    copy: () => can.delete(),
    paste: () => !!copied.value && copied.value.sampleRate === sound.value?.sampleRate,
    undo: () => past.value.length > 0,
    redo: () => future.value.length > 0,
  };

  async function edit(what: Edit): Promise<void> {
    if (state.value !== 'idle' || !can[what]()) {
      throw new AppError('sound-editor.nothing', 'Nothing to do this with', { what });
    }
    if (what === 'undo') {
      return step(past, future);
    }
    if (what === 'redo') {
      return step(future, past);
    }
    const now = sound.value!;
    const { from, to } = await cuts(marked.value);
    // changed meanwhile, by a second press: that one counts
    if (sound.value !== now) {
      return;
    }
    const part = slice(now.pieces, from, to);
    if (what === 'copy') {
      copied.value = { ...now, pieces: part };
    } else if (what === 'delete') {
      change({ ...now, pieces: replace(now.pieces, from, to) }, { from, to: from });
    } else if (what === 'keep') {
      change({ ...now, pieces: part }, NOTHING);
    } else if (what === 'silence') {
      change({ ...now, pieces: replace(now.pieces, from, to, [{ offset: 0, length: to - from }]) }, { from, to });
    } else {
      const { pieces, channels } = copied.value!;
      change(
        { ...now, channels: Math.max(now.channels, channels), pieces: replace(now.pieces, from, to, pieces) },
        { from, to: from + lengthOf(pieces) },
      );
    }
  }

  /** Samples as a recording on this device. */
  async function keep(channels: readonly Float32Array[], sampleRate: number): Promise<{ id: string; frames: number }> {
    const writer = await store.create({ sampleRate, channels: channels.length });
    writer.write(channels);
    const { id, frames } = await writer.finish();
    if (frames < channels[0]!.length) {
      await store.remove(id);
      throw new AppError('audio.full', 'No room for the sound');
    }
    return { id, frames };
  }

  /** What a change is for: what is marked – or all of it, and for a fade the first or last moments. */
  async function partFor(how: Change): Promise<Marked> {
    const { from, to } = marked.value;
    if (to > from) {
      return cuts({ from, to });
    }
    const all = length.value;
    const fade = Math.min(Math.floor(all / 2), Math.round(FADE * sound.value!.sampleRate));
    return { from: how === 'fadeOut' ? all - fade : 0, to: how === 'fadeIn' ? fade : all };
  }
  /** The noise learned – or the whole sound, whose quiet moments tell, also when only a loud part is marked. */
  async function noiseSample(now: EditedSound): Promise<NoiseSample> {
    const learned = noise.value?.sampleRate === now.sampleRate ? noise.value : undefined;
    const { pieces } = learned ?? now;
    return { sound: await readPieces(pieces, now.channels, 0, lengthOf(pieces), store.read), pure: !!learned };
  }
  /** Learns the noise from what is marked; with nothing marked it is forgotten. */
  function learnNoise(): void {
    const { from, to } = marked.value;
    noise.value = sound.value && to > from ? { ...sound.value, pieces: slice(sound.value.pieces, from, to) } : undefined;
  }

  /**
   * Changes the samples of what is marked. The part becomes a recording of its own, so the one before stays for undo.
   * shortcut: worked out where it is called – minutes of tempo, pitch or tuning stall the page; a worker when that hurts.
   */
  async function alter(how: Change, amount?: number): Promise<void> {
    const now = sound.value;
    if (state.value !== 'idle' || !now || !length.value) {
      throw new AppError('sound-editor.nothing', 'No sound to change', { how });
    }
    playback.stop();
    state.value = 'working';
    try {
      // the page says so first
      await new Promise((resolve) => setTimeout(resolve, 30));
      const { from, to } = await partFor(how);
      const before = await readPieces(now.pieces, now.channels, from, to - from, store.read);
      const { id, frames } = await keep(
        await changed(
          how,
          before,
          now.sampleRate,
          amount,
          () => ctx.services.get('audioTools'),
          () => noiseSample(now),
        ),
        now.sampleRate,
      );
      const pieces = replace(now.pieces, from, to, [{ sourceId: id, offset: 0, length: frames }]);
      const place = Math.min(marked.value.from, lengthOf(pieces));
      const wasMarked = marked.value.to > marked.value.from;
      change({ ...now, pieces }, wasMarked ? { from, to: from + frames } : { from: place, to: place });
    } finally {
      state.value = 'idle';
    }
  }

  /** The whole sound as one stretch of one recording, as a clip of a song wants it. */
  async function clip(): Promise<{ name: string; sourceId: string; offsetSamples: number; lengthSamples: number }> {
    const now = sound.value;
    if (state.value !== 'idle' || !now || !length.value) {
      throw new AppError('sound-editor.nothing', 'No sound to hand on');
    }
    const [only, more] = now.pieces;
    if (only?.sourceId && !more) {
      return { name: now.name, sourceId: only.sourceId, offsetSamples: only.offset, lengthSamples: only.length };
    }
    state.value = 'saving';
    try {
      const { pieces, channels, sampleRate, name } = now;
      const writer = await store.create({ sampleRate, channels });
      try {
        for (let at = 0; at < length.value; at += CHUNK * sampleRate) {
          writer.write(await readPieces(pieces, channels, at, Math.min(length.value - at, CHUNK * sampleRate), store.read));
        }
      } catch (error) {
        await writer.discard().catch(() => {});
        throw error;
      }
      const { id, frames } = await writer.finish();
      if (frames < length.value) {
        await store.remove(id);
        throw new AppError('audio.full', 'No room for the sound');
      }
      return { name, sourceId: id, offsetSamples: 0, lengthSamples: frames };
    } finally {
      state.value = 'idle';
    }
  }

  /** Another sound in place of the one there – which undo brings back. */
  const take = (name: string, id: string, sampleRate: number, channels: number, frames: number) =>
    change({ name, sampleRate, channels, pieces: [{ sourceId: id, offset: 0, length: frames }] }, NOTHING);

  async function open(file: File): Promise<void> {
    if (state.value !== 'idle') {
      return;
    }
    playback.stop();
    state.value = 'reading';
    try {
      const sampleRate = engine.context.sampleRate;
      const decoded = await files.decode(file, sampleRate).catch((error: unknown) => {
        throw new AppError('sound-editor.cannotRead', `Cannot read ${file.name}: ${String(error)}`, { name: file.name });
      });
      const channels = Array.from({ length: Math.min(2, decoded.numberOfChannels) }, (_, c) => decoded.getChannelData(c));
      const { id, frames } = await keep(channels, sampleRate);
      take(file.name.replace(/\.[^.]+$/, '').trim() || file.name, id, sampleRate, channels.length, frames);
    } finally {
      state.value = 'idle';
    }
  }

  /** Recordings already on this device, one after the other. */
  function openSound({ name, sampleRate, channels, pieces }: EditedSound): void {
    if (state.value !== 'idle' || !lengthOf(pieces)) {
      throw new AppError('sound-editor.nothing', 'Busy, or no sound');
    }
    change({ name, sampleRate, channels, pieces }, NOTHING);
  }

  let recording: { frames: number; peak: number; finish(): Promise<void> } | undefined;
  /** Stopped before the microphone was even open. */
  let stopped = false;
  /** Records from the microphone until `stopRecording`; what is there makes room for it. */
  async function record(name: string): Promise<void> {
    if (state.value !== 'idle') {
      return;
    }
    playback.stop();
    state.value = 'recording';
    stopped = false;
    let writer: Awaited<ReturnType<typeof store.create>> | undefined;
    const using: Disposable[] = [];
    const release = () => using.forEach((d) => d.dispose());
    try {
      await engine.resume();
      const mic = await input.input.acquire();
      using.unshift(mic);
      const { sampleRate } = engine.context;
      // the disk is full: what is written so far is kept
      const file = await store.create({ sampleRate, channels: 1 }, (error) => {
        ctx.ui.toast({ kind: 'error', text: `errors.${error.code}` });
        void stopRecording();
      });
      writer = file;
      const now = {
        frames: 0,
        peak: 0,
        async finish() {
          release();
          const { id, frames } = await file.finish();
          if (frames) {
            take(name, id, sampleRate, 1, frames);
          }
        },
      };
      let first = -1;
      using.unshift(
        await input.tap(mic.source, ({ frame, samples }) => {
          first = first < 0 ? frame : first;
          // the device skipped some: silence instead, so that the rest stays in time
          const missing = frame - first - now.frames;
          if (missing > 0) {
            file.write([new Float32Array(missing)]);
            now.frames += missing;
          }
          file.write([samples]);
          now.frames += samples.length;
          now.peak = Math.max(now.peak * 0.98, input.measureLevel(samples).peak);
        }),
      );
      recording = now;
    } catch (error) {
      release();
      await writer?.discard().catch(() => {});
      state.value = 'idle';
      throw error;
    }
    if (stopped) {
      await stopRecording();
    }
  }
  async function stopRecording(): Promise<void> {
    stopped = true;
    const done = recording;
    recording = undefined;
    if (done) {
      await done.finish().finally(() => (state.value = 'idle'));
    }
  }

  return {
    sound,
    smooth,
    marked,
    length,
    state,
    loaded,
    playback,
    can,
    mark,
    edit,
    alter,
    noise,
    learnNoise,
    clip,
    open,
    openSound,
    record,
    stopRecording,
    /** How long the recording is by now (seconds), and how loud it is (0 … 1). */
    recorded: () => ({ seconds: (recording?.frames ?? 0) / engine.context.sampleRate, peak: recording?.peak ?? 0 }),
    /** What is marked – or all from the place marked on. */
    async play(): Promise<void> {
      const { from, to } = marked.value;
      if (sound.value && state.value === 'idle') {
        const start = from === to && from >= length.value ? 0 : from;
        await playback.play(sound.value, start, to > from ? to : length.value);
      }
    },
    /** Runs `write` with all samples of the sound. shortcut: all in memory, about 23 MB a minute of stereo – the encoders want it so. */
    async save<R>(write: (samples: Float32Array[], sampleRate: number, name: string) => Promise<R>): Promise<R> {
      if (state.value !== 'idle' || !sound.value || !length.value) {
        throw new AppError('sound-editor.nothing', 'No sound to save');
      }
      state.value = 'saving';
      try {
        const { pieces, channels, sampleRate, name } = sound.value;
        return await write(await readPieces(pieces, channels, 0, length.value, store.read), sampleRate, name);
      } finally {
        state.value = 'idle';
      }
    },
    dispose() {
      playback.stop();
      void stopRecording();
    },
  };
}
