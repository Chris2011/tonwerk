<script setup lang="ts">
import { useRafFn } from '@vueuse/core';
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwPageHeader } from '@/shared/ui';
import { dbOf, holdPeak } from './levels';
import MixerStrip from './MixerStrip.vue';

/** The mix of the open song: a strip for each track, the buses, the master. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();

const project = computed(() => ctx.project.get());
const tracks = computed(() => project.value.tracks.filter((tr) => tr.kind !== 'bus'));
const buses = computed(() => project.value.tracks.filter((tr) => tr.kind === 'bus'));

async function run(id: string, params?: unknown): Promise<void> {
  const result = await ctx.commands.execute(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
}
const addBus = () => run('track.add', { kind: 'bus', name: t('mixer.busName', { n: buses.value.length + 1 }) });

// levels, read once a frame; the highest held a moment
const levels = shallowRef(new Map<string, { db: number; held: number }>());
const holds = new Map<string, { db: number; at: number }>();
const meters = (() => {
  try {
    return ctx.services.get('player');
  } catch {
    return undefined;
  }
})();
useRafFn(() => {
  const now = performance.now();
  const next = new Map<string, { db: number; held: number }>();
  for (const [id, peak] of meters?.meters() ?? []) {
    const db = dbOf(peak);
    const held = holdPeak(holds.get(id), db, now);
    holds.set(id, held);
    next.set(id, { db, held: held.db });
  }
  levels.value = next;
});
const effects = (() => {
  try {
    return ctx.services.get('effects').list();
  } catch {
    return [];
  }
})();
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');
const inserting = (trackId: string) => ({
  effects,
  pro: pro.value,
  onInsertAdd: (effect: string) => run('insert.add', { trackId, effect }),
  onInsertSet: (id: string, params: Record<string, number>) => run('insert.set', { trackId, id, params }),
  onInsertBypass: (id: string, bypass: boolean) => run('insert.set', { trackId, id, bypass }),
  onInsertRemove: (id: string) => run('insert.remove', { trackId, id }),
});
const level = (id: string) => levels.value.get(id) ?? { db: -Infinity, held: -Infinity };
</script>

<template>
  <section class="space-y-4 pb-20" data-testid="mixer">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('mixer.back') }}</TwButton>
    <TwPageHeader :title="t('mixer.title', { title: project.title })" :subtitle="t('mixer.subtitle')" />
    <p v-if="!tracks.length" class="opacity-70">{{ t('mixer.empty') }}</p>
    <ul v-else class="flex gap-2 overflow-x-auto pb-2" data-testid="mixer-strips">
      <MixerStrip
        v-for="track in tracks"
        :key="track.id"
        kind="track"
        :name="track.name"
        :volume-db="track.volumeDb"
        :pan="track.pan"
        :mute="track.mute"
        :solo="track.solo"
        :sends="track.sends"
        :buses="buses"
        :inserts="track.inserts"
        v-bind="{ ...level(track.id), ...inserting(track.id) }"
        @volume="run('track.set', { id: track.id, volumeDb: $event })"
        @pan="run('track.set', { id: track.id, pan: $event })"
        @mute="run('track.set', { id: track.id, mute: !track.mute })"
        @solo="run('track.set', { id: track.id, solo: !track.solo })"
        @send-add="run('send.add', { trackId: track.id, target: $event })"
        @send-level="(id, levelDb) => run('send.set', { trackId: track.id, id, levelDb })"
        @send-pre="(id, preFader) => run('send.set', { trackId: track.id, id, preFader })"
        @send-remove="run('send.remove', { trackId: track.id, id: $event })"
      />
      <MixerStrip
        v-for="bus in buses"
        :key="bus.id"
        kind="bus"
        :name="bus.name"
        :volume-db="bus.volumeDb"
        :pan="bus.pan"
        :mute="bus.mute"
        :inserts="bus.inserts"
        v-bind="{ ...level(bus.id), ...inserting(bus.id) }"
        class="bg-base-200"
        @volume="run('track.set', { id: bus.id, volumeDb: $event })"
        @pan="run('track.set', { id: bus.id, pan: $event })"
        @mute="run('track.set', { id: bus.id, mute: !bus.mute })"
      />
      <li class="flex w-28 shrink-0 flex-col items-center justify-center">
        <TwButton size="sm" variant="outline" data-testid="mixer-add-bus" @click="addBus">＋ {{ t('mixer.addBus') }}</TwButton>
      </li>
      <MixerStrip
        kind="master"
        :name="t('mixer.master')"
        :volume-db="project.masterDb ?? 0"
        v-bind="level('master')"
        class="ms-auto border-primary"
        data-testid="mixer-master"
        @volume="run('project.setMaster', { volumeDb: $event })"
      />
    </ul>
    <p class="text-sm opacity-70">{{ t('mixer.hint') }}</p>
  </section>
</template>
