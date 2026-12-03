<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useTemplateRef } from 'vue';

/**
 * The score with a cursor: alphaTab renders the played track here for its player (`backing.ts`) and moves the cursor
 * as the backing plays; it scrolls inside its box. Hidden (but rendered) while the falling notes are shown.
 */
const { shown } = defineProps<{ shown: boolean }>();
const { t } = useI18n();
const scroller = useTemplateRef<HTMLElement>('scroller');
const sheet = useTemplateRef<HTMLElement>('sheet');
defineExpose({ scroller, sheet });
/** Same height as the falling notes, so switching views moves nothing below. */
const LOOKS = { true: 'h-72 overflow-y-auto border', false: 'h-0 overflow-hidden' } as const;
</script>

<template>
  <div
    ref="scroller"
    class="rounded-box border-base-300 isolate bg-white text-black"
    :class="LOOKS[`${shown}`]"
    :aria-hidden="!shown"
    :aria-label="t('play-along.page.score')"
    role="region"
    data-testid="play-along-score"
  >
    <div ref="sheet" />
  </div>
</template>

<style scoped>
/* alphaTab's cursor is plain elements it leaves to the page to style (as in the tab player). */
:deep(.at-cursor-bar) {
  background: color-mix(in oklab, var(--color-primary) 15%, transparent);
}
:deep(.at-cursor-beat) {
  background: var(--color-primary);
}
</style>
