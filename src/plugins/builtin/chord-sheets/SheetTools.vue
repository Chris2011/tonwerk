<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwIconButton, TwSegmentedControl, TwSelect, TwToggle } from '@/shared/ui';
import { MAX_CAPO, SPEEDS, type SheetView, type Spelling, type ViewChange } from './chordView';

/**
 * The sheet's tools: transpose down and up, the capo with the easiest-shapes suggestion, simplify; pro mode adds ♯/♭.
 * Emits each change; the view runs it as a command.
 */
const { view, capo, suggested, pro } = defineProps<{ view: SheetView; capo: number; suggested: number; pro: boolean }>();
const emit = defineEmits<{ change: [change: ViewChange] }>();
const { t } = useI18n();

const signed = computed(() => (view.transpose > 0 ? `+${view.transpose}` : String(view.transpose)));
const capoName = (fret: number) => (fret ? t('chord-sheets.capo.fret', { fret }) : t('chord-sheets.capo.none'));
const capoOptions = computed(() => Array.from({ length: MAX_CAPO + 1 }, (_, fret) => ({ value: String(fret), label: capoName(fret) })));
const capoModel = computed({ get: () => String(capo), set: (v) => emit('change', { capo: Number(v) }) });
const simplify = computed({ get: () => view.simplify, set: (on) => emit('change', { simplify: on }) });
const SPELLINGS = ['auto', 'sharp', 'flat'] as const;
const spellingOptions = computed(() => SPELLINGS.map((value) => ({ value, label: t(`chord-sheets.spelling.${value}`) })));
const spelling = computed<Spelling | 'auto'>({ get: () => view.spelling ?? 'auto', set: (v) => emit('change', { spelling: v }) });
/** The suggestion keeps its place when it has nothing to suggest, so nothing moves. */
const SUGGESTION = { true: 'invisible', false: '' } as const;
</script>

<template>
  <div class="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3" data-testid="chord-sheet-tools">
    <div class="flex items-center gap-1" role="group" :aria-label="t('chord-sheets.transpose.label')">
      <TwIconButton
        size="sm"
        :label="t('chord-sheets.transpose.down')"
        data-testid="transpose-down"
        @click="emit('change', { transpose: view.transpose - 1 })"
      >
        −
      </TwIconButton>
      <span class="min-w-28 text-center text-sm tabular-nums" aria-live="polite" data-testid="transpose-value">
        {{ t('chord-sheets.transpose.value', { semitones: signed }) }}
      </span>
      <TwIconButton
        size="sm"
        :label="t('chord-sheets.transpose.up')"
        data-testid="transpose-up"
        @click="emit('change', { transpose: view.transpose + 1 })"
      >
        +
      </TwIconButton>
    </div>
    <div class="flex items-center gap-2">
      <TwSelect v-model="capoModel" :options="capoOptions" size="sm" :label="t('chord-sheets.capo.label')" data-testid="capo-select" />
      <TwButton
        size="sm"
        variant="ghost"
        :class="SUGGESTION[`${suggested === capo}`]"
        data-testid="capo-suggest"
        @click="emit('change', { capo: suggested })"
      >
        {{ t('chord-sheets.capo.suggest', { capo: capoName(suggested) }) }}
      </TwButton>
    </div>
    <div class="flex items-center gap-1" role="group" :aria-label="t('chord-sheets.scroll.speed')">
      <TwIconButton
        size="sm"
        :label="t('chord-sheets.scroll.slower')"
        :disabled="view.speed <= SPEEDS.min"
        data-testid="speed-down"
        @click="emit('change', { speed: view.speed - SPEEDS.step })"
      >
        −
      </TwIconButton>
      <span class="min-w-24 text-center text-sm tabular-nums" aria-live="polite" data-testid="speed-value">
        {{ t('chord-sheets.scroll.value', { percent: view.speed }) }}
      </span>
      <TwIconButton
        size="sm"
        :label="t('chord-sheets.scroll.faster')"
        :disabled="view.speed >= SPEEDS.max"
        data-testid="speed-up"
        @click="emit('change', { speed: view.speed + SPEEDS.step })"
      >
        +
      </TwIconButton>
    </div>
    <TwToggle v-model="simplify" :label="t('chord-sheets.simplify')" data-testid="simplify" />
    <TwSegmentedControl
      v-if="pro"
      v-model="spelling"
      :options="spellingOptions"
      :label="t('chord-sheets.spelling.label')"
      test-id-prefix="spelling"
    />
  </div>
</template>
