<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import type { PluginContext } from '@/plugin-api';
import { TwCardButton, TwPageHeader, TwSegmentedControl } from '@/shared/ui';
import { BEATS } from './steps';

/** Which beat to begin with, in a song of its own or in the open one (`?song`, from the studio). */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const route = useRoute();

const project = computed(() => ctx.project.get());
const where = shallowRef(route.query.song === undefined ? 'new' : 'open');
const places = computed(() => [
  { value: 'new', label: t('beat-maker.newSong') },
  { value: 'open', label: project.value.title },
]);
const busy = shallowRef(false);

async function begin(beat: string): Promise<void> {
  busy.value = true;
  try {
    if (where.value === 'new') {
      await run('project.new', { title: t('beat-maker.songTitle') });
    }
    const clipId = await run<string>('beat-maker.add', { beat });
    await run('beat-maker.open', { clipId });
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
  <section class="space-y-6 pb-20" data-testid="beat-start">
    <TwPageHeader :title="t('beat-maker.new')" :subtitle="t('beat-maker.startSubtitle')" />
    <TwSegmentedControl
      v-if="project.tracks.length"
      v-model="where"
      :options="places"
      :label="t('beat-maker.where')"
      test-id-prefix="beat-where"
    />
    <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <li v-for="beat in BEATS" :key="beat.id">
        <TwCardButton
          class="h-full"
          :icon="beat.icon"
          :title="t(`beat-maker.beats.${beat.id}.name`)"
          :description="t(`beat-maker.beats.${beat.id}.text`)"
          :disabled="busy"
          :data-testid="`beat-begin-${beat.id}`"
          @click="begin(beat.id)"
        />
      </li>
    </ul>
  </section>
</template>
