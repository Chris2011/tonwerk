<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import type { PluginContext } from '@/plugin-api';
import { TwCardButton, TwPageHeader, TwSegmentedControl } from '@/shared/ui';
import { INSTRUMENTS, ON_STAFF } from './instruments';

/** What the tab is for, in a song of its own or in the open one (`?song`, from the studio). */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const route = useRoute();

const project = computed(() => ctx.project.get());
const where = shallowRef(route.query.song === undefined ? 'new' : 'open');
const places = computed(() => [
  { value: 'new', label: t('notation-editor.newSong') },
  { value: 'open', label: project.value.title },
]);
const kinds = [
  { id: 'tab', instruments: INSTRUMENTS },
  { id: 'staff', instruments: ON_STAFF },
] as const;
const busy = shallowRef(false);

async function begin(instrument: string, asText = false): Promise<void> {
  busy.value = true;
  try {
    if (where.value === 'new') {
      await run('project.new', { title: t('notation-editor.songTitle') });
    }
    const clipId = await run<string>('notation-editor.add', { instrument });
    await (asText ? ctx.ui.navigate(`/notation-editor/${clipId}/text`) : run('notation-editor.open', { clipId }));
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
    <div v-for="{ id: kind, instruments } in kinds" :key="kind" class="space-y-3">
      <h2 class="font-display text-xl font-semibold">{{ t(`notation-editor.kinds.${kind}`) }}</h2>
      <ul class="grid gap-4 sm:grid-cols-3">
        <li v-for="({ icon }, id) in instruments" :key="id">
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
    </div>
    <div class="space-y-3">
      <h2 class="font-display text-xl font-semibold">{{ t('notation-editor.kinds.text') }}</h2>
      <TwCardButton
        icon="⌨️"
        :title="t('notation-editor.text.begin')"
        :description="t('notation-editor.text.beginText')"
        :disabled="busy"
        data-testid="tab-begin-text"
        @click="begin('piano', true)"
      />
    </div>
  </section>
</template>
