<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { tabOf, timelineOf, type PluginContext } from '@/plugin-api';
import { TwButton } from '@/shared/ui';
import StaffEditorView from './StaffEditorView.vue';
import TabEditorView from './TabEditorView.vue';

/** A clip of notes, edited as what it is: a tab, or notes on a staff. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const route = useRoute();
const clipId = computed(() => String(route.params.clipId));
const kind = computed(() => {
  const project = ctx.project.get();
  const clip = project.tracks.flatMap((tr) => (tr.kind === 'instrument' ? tr.clips : [])).find((c) => c.id === clipId.value);
  return clip && (tabOf(clip, timelineOf(project), project.ppq) ? 'tab' : 'staff');
});
</script>

<template>
  <section class="space-y-4 pb-20" data-testid="tab-editor">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('notation-editor.back') }}</TwButton>
    <p v-if="!kind" class="opacity-70" data-testid="tab-gone">{{ t('notation-editor.gone') }}</p>
    <TabEditorView v-else-if="kind === 'tab'" :key="clipId" :ctx="ctx" :clip-id="clipId" />
    <StaffEditorView v-else :key="`staff ${clipId}`" :ctx="ctx" :clip-id="clipId" />
  </section>
</template>
