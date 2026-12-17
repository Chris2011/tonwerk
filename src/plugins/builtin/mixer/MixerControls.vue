<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton, TwRange } from '@/shared/ui';
import type { Knob, SmartKnob } from './smart';

/**
 * Knobs that turn several things at once. Simple mode: four for every track in plain words. Pro mode: the track's own,
 * each mapped to whatever it should turn.
 */
const { controls, pro, name, knobs } = defineProps<{
  controls: readonly Knob[];
  pro: boolean;
  name: string;
  /** Simple mode: where each knob is (those whose effect is there). */
  knobs: readonly { knob: SmartKnob; value: number }[];
}>();
const emit = defineEmits<{ smart: [knob: SmartKnob['id'], value: number]; turn: [id: string, value: number]; edit: [id?: string] }>();
const { t, te } = useI18n();
const nameOf = (control: Knob) => (te(control.name) ? t(control.name) : control.name);
const percent = (v: number) => Math.round(v * 100);
</script>

<template>
  <div class="w-full space-y-1 border-t border-base-300 pt-2 text-xs" data-testid="mixer-controls">
    <template v-if="!pro">
      <label v-for="{ knob, value } in knobs" :key="knob.id" class="block space-y-0.5" data-testid="mixer-smart">
        <span class="flex justify-between"
          ><span>{{ t(`mixer.smart.${knob.id}`) }}</span
          ><span class="tabular-nums">{{ percent(value) }}</span></span
        >
        <TwRange
          :model-value="percent(value)"
          :min="0"
          :max="100"
          :label="t('mixer.smart.of', { knob: t(`mixer.smart.${knob.id}`), name })"
          @update:model-value="emit('smart', knob.id, $event / 100)"
        />
      </label>
      <p v-if="!knobs.length" class="opacity-70">{{ t('mixer.smart.none') }}</p>
    </template>
    <template v-else>
      <div v-for="control in controls" :key="control.id" class="space-y-0.5" data-testid="mixer-control">
        <span class="flex items-center gap-1">
          <span class="min-w-0 flex-1 truncate" :title="nameOf(control)">{{ nameOf(control) }}</span>
          <TwButton
            size="xs"
            variant="ghost"
            square
            :aria-label="t('mixer.smart.edit', { knob: nameOf(control) })"
            data-testid="mixer-control-edit"
            @click="emit('edit', control.id)"
            >⚙</TwButton
          >
        </span>
        <TwRange
          :model-value="percent(control.value)"
          :min="0"
          :max="100"
          :label="t('mixer.smart.of', { knob: nameOf(control), name })"
          data-testid="mixer-control-value"
          @update:model-value="emit('turn', control.id, $event / 100)"
        />
      </div>
      <TwButton size="xs" variant="outline" block data-testid="mixer-control-add" @click="emit('edit')"
        >＋ {{ t('mixer.smart.add') }}</TwButton
      >
    </template>
  </div>
</template>
