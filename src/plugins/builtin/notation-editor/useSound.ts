import { useRafFn } from '@vueuse/core';
import { onBeforeUnmount, shallowRef } from 'vue';
import type { PluginContext } from '@/plugin-api';

const VELOCITY = 92;
const SHORT_MS = 400;

/** What an editor lets hear: the song from a tick on, and a note for a moment on the instrument of its track. */
export function useSound(ctx: PluginContext) {
  const audio = ctx.services.get('audio');
  const playing = shallowRef(false);
  /** Where the song is while it plays. */
  const position = shallowRef<number>();
  useRafFn(() => {
    playing.value = audio.song.playing;
    position.value = playing.value ? audio.song.positionTick : undefined;
  });
  async function play(tick: number): Promise<void> {
    if (audio.song.playing) {
      await ctx.commands.execute('song.stop');
      return;
    }
    audio.song.seek(audio.song.secondsAt(tick));
    await ctx.commands.execute('song.play');
  }

  let letGo: (() => void) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function quiet(): void {
    clearTimeout(timer);
    letGo?.();
    letGo = undefined;
  }
  function sound(trackId: string, pitch: number): void {
    quiet();
    try {
      letGo = ctx.services.get('player').hold(trackId, pitch, VELOCITY);
      timer = setTimeout(quiet, SHORT_MS);
    } catch {
      letGo = undefined;
    }
  }
  onBeforeUnmount(() => {
    quiet();
    if (audio.song.playing) {
      void ctx.commands.execute('song.stop');
    }
  });
  return { playing, position, play, sound };
}
