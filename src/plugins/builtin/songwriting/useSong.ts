import { useIntervalFn } from '@vueuse/core';
import { computed, onUnmounted, shallowRef } from 'vue';
import type { PluginContext } from '@/plugin-api';

/** What the pages on the open song share: its commands, with a toast when one fails, and the song to listen to. */
export function useSong(ctx: PluginContext) {
  const settings = ctx.services.get('settings');
  const { song } = ctx.services.get('audio');
  const busy = shallowRef(false);
  async function run<R>(id: string, params?: unknown): Promise<R | undefined> {
    busy.value = true;
    const result = await ctx.commands.execute<R>(id, params);
    busy.value = false;
    if (result.ok) {
      return result.value;
    }
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
    return undefined;
  }
  const sounds = shallowRef(song.playing);
  useIntervalFn(() => (sounds.value = song.playing), 100);
  async function listen(): Promise<void> {
    if (song.playing) {
      await run('song.stop');
      return;
    }
    song.seek(0);
    await run('song.play', {});
  }
  onUnmounted(() => song.stop());
  return { pro: computed(() => settings.mode() === 'pro'), project: computed(() => ctx.project.get()), busy, run, sounds, listen };
}
