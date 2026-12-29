<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import type { PluginContext } from '@/plugin-api';
import { TwCardButton, TwPageHeader, TwSegmentedControl } from '@/shared/ui';

/** What the tab is for, in a song of its own or in the open one (`?song`, from the studio). */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const route = useRoute();
const INSTRUMENTS = [
  { id: 'guitar', icon: '🎸' },
  { id: 'bass', icon: '🎵' },
  { id: 'ukulele', icon: '🌴' },
];

const project = computed(() => ctx.project.get());
const where = shallowRef(route.query.song === undefined ? 'new' : 'open');
const places = computed(() => [
  { value: 'new', label: t('notation-editor.newSong') },
  { value: 'open', label: project.value.title },
]);
const busy = shallowRef(false);

async function begin(instrument: string): Promise<void> {
  busy.value = true;
  try {
    if (where.value === 'new') {
      await run('project.new', { title: t('notation-editor.songTitle') });
    }
    await run('notation-editor.open', { clipId: await run<string>('notation-editor.add', { instrument }) });
  } catch {
    // told already
  } finally {
    busy.value = false;
  }
}
async function run<R>(id: string, params: unknown): Promise<R> {
  const result = await ctx.commands.execute<R>(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
    throw result.error;
  }
  return result.value;
}
</script>

<template>
  <section class="space-y-6 pb-20" data-testid="tab-start">
    <TwPageHeader :title="t('notation-editor.new')" :subtitle="t('notation-editor.startSubtitle')" />
    <TwSegmentedControl
      v-if="project.tracks.length"
      v-model="where"
      :options="places"
      :label="t('notation-editor.where')"
      test-id-prefix="tab-where"
    />
    <ul class="grid gap-4 sm:grid-cols-3">
      <li v-for="{ id, icon } in INSTRUMENTS" :key="id">
        <TwCardButton
          class="h-full"
          :icon="icon"
          :title="t(`notation-editor.instruments.${id}.name`)"
          :description="t(`notation-editor.instruments.${id}.text`)"
          :disabled="busy"
          :data-testid="`tab-begin-${id}`"
          @click="begin(id)"
        />
      </li>
    </ul>
  </section>
</template>
