<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { tabOf, timelineOf, type PluginContext } from '@/plugin-api';
import { TwButton } from '@/shared/ui';
import StaffEditorView from './StaffEditorView.vue';
import TabEditorView from './TabEditorView.vue';
import TextView from './TextView.vue';

/** A clip of notes, edited as what it is – a tab, or notes on a staff – or as text. */
const { ctx, asText } = defineProps<{ ctx: PluginContext; asText?: boolean }>();
const { t } = useI18n();
const route = useRoute();
const clipId = computed(() => String(route.params.clipId));
const other = computed(() => `/notation-editor/${encodeURIComponent(clipId.value)}${asText ? '' : '/text'}`);
const kind = computed(() => {
  const project = ctx.project.get();
  const clip = project.tracks.flatMap((tr) => (tr.kind === 'instrument' ? tr.clips : [])).find((c) => c.id === clipId.value);
  return clip && (tabOf(clip, timelineOf(project), project.ppq) ? 'tab' : 'staff');
});
</script>

<template>
  <section class="space-y-4 pb-20" data-testid="tab-editor">
    <div class="flex flex-wrap justify-between gap-2">
      <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('notation-editor.back') }}</TwButton>
      <TwButton v-if="kind" variant="ghost" size="sm" :to="other" data-testid="editor-switch">{{
        t(`notation-editor.text.${asText ? kind : 'open'}`)
      }}</TwButton>
    </div>
    <p v-if="!kind" class="opacity-70" data-testid="tab-gone">{{ t('notation-editor.gone') }}</p>
    <TextView v-else-if="asText" :key="`text ${clipId}`" :ctx="ctx" :clip-id="clipId" />
    <TabEditorView v-else-if="kind === 'tab'" :key="clipId" :ctx="ctx" :clip-id="clipId" />
    <StaffEditorView v-else :key="`staff ${clipId}`" :ctx="ctx" :clip-id="clipId" />
  </section>
</template>
