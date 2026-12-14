<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwIconButton, TwToggle } from '@/shared/ui';
import type { Studio } from './studio';

/**
 * Pro mode: each sung note of the chosen recording as a bar – how far off it is, a semitone higher or lower, and its
 * drift and vibrato straightened. Nothing changes until “In tune”.
 */
const { studio, clipId, busy } = defineProps<{ studio: Studio; clipId: string; busy: boolean }>();
const emit = defineEmits<{ tune: [notes: { move: number; straighten: number }[]] }>();
const { t } = useI18n();

interface Sung {
  start: number;
  length: number;
  midi: number;
}
const notes = shallowRef<Sung[]>();
const edits = shallowRef<{ move: number; straighten: number }[]>([]);
const loading = shallowRef(false);
watch(
  () => clipId,
  () => (notes.value = undefined),
);
async function load(): Promise<void> {
  loading.value = true;
  try {
    notes.value = await studio.execute<Sung[]>('audio-tools.notes', { id: clipId });
    edits.value = notes.value.map(() => ({ move: 0, straighten: 0 }));
  } catch (error) {
    studio.tell(error);
  } finally {
    loading.value = false;
  }
}
const edit = (i: number, change: Partial<{ move: number; straighten: number }>) =>
  (edits.value = edits.value.map((e, n) => (n === i ? { ...e, ...change } : e)));
// the bars: as long as the notes, as high as their pitch, over the time of the take
const rows = computed(() => {
  const all = notes.value ?? [];
  const end = Math.max(...all.map((n) => n.start + n.length), 1);
  const low = Math.min(...all.map((n) => n.midi)) - 1;
  const span = Math.max(...all.map((n) => n.midi)) + 1 - low;
  return all.map((n, i) => {
    const target = Math.round(n.midi) + (edits.value[i]?.move ?? 0);
    return {
      cents: Math.round((n.midi - Math.round(n.midi)) * 100),
      from: studio.noteName(Math.round(n.midi)),
      to: studio.noteName(target),
      style: {
        left: `${(n.start / end) * 100}%`,
        width: `${Math.max(1, (n.length / end) * 100)}%`,
        bottom: `${((target - low) / span) * 100}%`,
      },
    };
  });
});
const cents = (c: number) => (c > 0 ? `+${c}` : String(c));
</script>

<template>
  <div class="space-y-2 text-sm" data-testid="studio-tune-notes">
    <TwButton v-if="!notes" size="sm" variant="outline" :disabled="busy || loading" data-testid="studio-tune-load" @click="load">{{
      t('studio.tune.show')
    }}</TwButton>
    <p v-else-if="!notes.length" role="status">{{ t('studio.tune.none') }}</p>
    <template v-else>
      <div class="bg-base-200 relative h-16 rounded" aria-hidden="true">
        <div v-for="(row, i) in rows" :key="i" class="bg-primary absolute h-1.5 rounded" :style="row.style" />
      </div>
      <ol class="max-h-48 space-y-1 overflow-y-auto" :aria-label="t('studio.tune.notes')">
        <li v-for="(row, i) in rows" :key="i" class="flex flex-wrap items-center gap-2" data-testid="studio-tune-note">
          <span class="w-28 whitespace-nowrap tabular-nums">{{ t('studio.tune.off', { note: row.from, cents: cents(row.cents) }) }}</span>
          <TwIconButton size="xs" :disabled="busy" :label="t('studio.tune.lower')" @click="edit(i, { move: edits[i]!.move - 1 })"
            >−</TwIconButton
          >
          <span class="w-10 text-center" data-testid="studio-tune-target">{{ row.to }}</span>
          <TwIconButton
            size="xs"
            :disabled="busy"
            :label="t('studio.tune.higher')"
            data-testid="studio-tune-up"
            @click="edit(i, { move: edits[i]!.move + 1 })"
            >+</TwIconButton
          >
          <TwToggle
            :model-value="edits[i]!.straighten > 0"
            :disabled="busy"
            :label="t('studio.tune.straighten')"
            @update:model-value="edit(i, { straighten: $event ? 1 : 0 })"
          />
        </li>
      </ol>
      <TwButton size="sm" :disabled="busy" data-testid="studio-tune-apply" @click="emit('tune', edits)">{{
        t('studio.tools.tune')
      }}</TwButton>
    </template>
  </div>
</template>
