<script setup lang="ts">
import { watchDebounced } from '@vueuse/core';
import { computed, onUnmounted, shallowRef, type ShallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwIconButton, TwPageHeader } from '@/shared/ui';
import type { ColumnState } from './launcher';

/** The song as a grid: a scene starts all its clips; in pro mode each clip and each column on its own. */
const { ctx, state, recording } = defineProps<{
  ctx: PluginContext;
  state: ShallowRef<Record<string, ColumnState>>;
  recording: ShallowRef<boolean>;
}>();
const { t } = useI18n();
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');
const project = computed(() => ctx.project.get());

interface Grid {
  scenes: { name: string; bars: [number, number] }[];
  columns: { trackId: string; name: string; filled: boolean[] }[];
}
const grid = shallowRef<Grid>({ scenes: [], columns: [] });
async function run<R>(id: string, params?: unknown): Promise<R | undefined> {
  const result = await ctx.commands.execute<R>(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
    return undefined;
  }
  return result.value;
}
// the song changes in place: a jam kept, an undo – the grid goes along
watchDebounced(project, async () => (grid.value = (await run<Grid>('clip-launcher.grid')) ?? grid.value), {
  deep: true,
  debounce: 100,
  immediate: true,
});
const empty = computed(() => !grid.value.columns.some((c) => c.filled.some(Boolean)));

const states = computed(() => Object.values(state.value));
const sceneState = (scene: number) =>
  states.value.some((s) => s.next === scene) ? 'next' : states.value.some((s) => s.playing === scene) ? 'playing' : undefined;
const anyPlaying = computed(() => states.value.some((s) => s.playing !== undefined));
const slotState = (trackId: string, scene: number) => {
  const s = state.value[trackId];
  return s?.next === scene ? 'next' : s?.playing === scene && s.next !== null ? 'playing' : undefined;
};
const bars = (scene: Grid['scenes'][number]) => t('clip-launcher.bars', { from: scene.bars[0], to: scene.bars[1] });

/** The jam goes into the song: after its end, so nothing there changes. */
async function keep(): Promise<void> {
  const bar = await run<number>('clip-launcher.keep');
  if (bar) {
    ctx.ui.toast({ kind: 'success', text: 'clip-launcher.kept', params: { bar } });
  }
}
// leaving while recording loses nothing
onUnmounted(async () => {
  if (recording.value) {
    await keep();
  }
  await run('clip-launcher.stop');
});
</script>

<template>
  <section class="space-y-5 pb-20" data-testid="clip-launcher">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('clip-launcher.back') }}</TwButton>
    <TwPageHeader :title="t('clip-launcher.title', { title: project.title })" :subtitle="t('clip-launcher.subtitle')" />
    <p v-if="empty" class="opacity-70" data-testid="clip-launcher-empty">{{ t('clip-launcher.empty') }}</p>
    <template v-else>
      <div class="flex flex-wrap items-center gap-3">
        <TwButton :disabled="!anyPlaying" data-testid="clip-launcher-stop" @click="run('clip-launcher.stop')"
          >■ {{ t('clip-launcher.stopAll') }}</TwButton
        >
        <TwButton v-if="recording.value" variant="primary" data-testid="clip-launcher-keep" @click="keep"
          >✓ {{ t('clip-launcher.keep') }}</TwButton
        >
        <TwButton v-else variant="outline" data-testid="clip-launcher-record" @click="run('clip-launcher.record')"
          >● {{ t('clip-launcher.record') }}</TwButton
        >
        <span v-if="recording.value" class="text-sm text-error" role="status" data-testid="clip-launcher-recording">{{
          t('clip-launcher.recording')
        }}</span>
      </div>
      <ul v-if="!pro" class="grid gap-2 sm:grid-cols-2" data-testid="clip-launcher-scenes">
        <li v-for="(scene, i) in grid.scenes" :key="i">
          <TwButton
            class="w-full justify-start"
            :variant="sceneState(i) ? 'primary' : 'outline'"
            :aria-pressed="sceneState(i) === 'playing'"
            data-testid="clip-launcher-scene"
            @click="run('clip-launcher.launch', { scene: i })"
          >
            {{ sceneState(i) === 'next' ? '…' : '▶' }} {{ scene.name }} <span class="opacity-70">{{ bars(scene) }}</span>
          </TwButton>
        </li>
      </ul>
      <div v-else class="overflow-x-auto" data-testid="clip-launcher-grid">
        <table class="border-separate border-spacing-1">
          <thead>
            <tr>
              <th />
              <th v-for="column in grid.columns" :key="column.trackId" class="min-w-24 text-left font-semibold">
                <span class="flex items-center gap-1">
                  <span class="truncate">{{ column.name }}</span>
                  <TwIconButton
                    size="sm"
                    variant="ghost"
                    :label="t('clip-launcher.stopTrack', { name: column.name })"
                    :disabled="state.value[column.trackId]?.playing === undefined"
                    data-testid="clip-launcher-stop-track"
                    @click="run('clip-launcher.stop', { trackIds: [column.trackId] })"
                    >■</TwIconButton
                  >
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(scene, i) in grid.scenes" :key="i">
              <th class="pr-2 text-left">
                <TwButton
                  size="sm"
                  :variant="sceneState(i) ? 'primary' : 'outline'"
                  :aria-label="t('clip-launcher.launchScene', { name: scene.name })"
                  data-testid="clip-launcher-scene"
                  @click="run('clip-launcher.launch', { scene: i })"
                  >▶ {{ scene.name }}</TwButton
                >
              </th>
              <td v-for="column in grid.columns" :key="column.trackId">
                <TwIconButton
                  v-if="column.filled[i]"
                  :variant="slotState(column.trackId, i) ? 'primary' : 'outline'"
                  :label="t('clip-launcher.launchSlot', { name: column.name, scene: scene.name })"
                  :aria-pressed="slotState(column.trackId, i) === 'playing'"
                  data-testid="clip-launcher-slot"
                  @click="run('clip-launcher.launch', { scene: i, trackIds: [column.trackId] })"
                  >{{ slotState(column.trackId, i) === 'next' ? '…' : '▶' }}</TwIconButton
                >
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="text-sm opacity-70">{{ t(pro ? 'clip-launcher.hintPro' : 'clip-launcher.hint') }}</p>
    </template>
  </section>
</template>
