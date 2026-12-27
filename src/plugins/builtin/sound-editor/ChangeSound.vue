<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwSelect } from '@/shared/ui';
import type { Change } from './change';

/** How the sound sounds: fades and volume, and behind "More" the audio tools – by a step, in pro mode by any amount. */
const { pro, disabled } = defineProps<{ pro: boolean; disabled: boolean }>();
const emit = defineEmits<{ change: [how: Change, amount?: number] }>();
const { t } = useI18n();

interface Tool {
  /** Its name in `sound-editor.changes`. */
  name: string;
  how: Change;
  icon: string;
  amount?: number;
  /** The amounts to choose from: in pro mode for each tool that has one. */
  amounts?: { value: string; label: string }[];
}
const FADES: Tool[] = [
  { name: 'fadeIn', how: 'fadeIn', icon: '◢' },
  { name: 'fadeOut', how: 'fadeOut', icon: '◣' },
];
const LEVELS: Tool[] = [
  { name: 'louder', how: 'gain', icon: '🔊', amount: 3 },
  { name: 'quieter', how: 'gain', icon: '🔉', amount: -3 },
];
const REVERSE: Tool = { name: 'reverse', how: 'reverse', icon: '⏪' };
const MORE: Tool[] = [
  { name: 'normalise', how: 'normalise', icon: '📈' },
  REVERSE,
  { name: 'pauses', how: 'pauses', icon: '⏩' },
  { name: 'tune', how: 'tune', icon: '🎤' },
  { name: 'slower', how: 'tempo', icon: '🐢', amount: 90 },
  { name: 'faster', how: 'tempo', icon: '🐇', amount: 110 },
  { name: 'higher', how: 'pitch', icon: '⬆️', amount: 1 },
  { name: 'lower', how: 'pitch', icon: '⬇️', amount: -1 },
];

const more = shallowRef(false);
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`.replace('-', '−'));
const choices = (amounts: number[], label: (n: number) => string) => amounts.map((n) => ({ value: String(n), label: label(n) }));
const PRO = computed<Tool[]>(() => [
  ...FADES,
  { name: 'gain', how: 'gain', icon: '🔊', amounts: choices([12, 6, 3, 1, -1, -3, -6, -12, -24], (n) => `${signed(n)} dB`) },
  { name: 'normalise', how: 'normalise', icon: '📈', amounts: choices([-0.1, -1, -3, -6], (n) => `${signed(n)} dB`) },
  { name: 'tempo', how: 'tempo', icon: '🐢', amounts: choices([50, 75, 90, 95, 105, 110, 125, 150, 200], (n) => `${n} %`) },
  {
    name: 'pitch',
    how: 'pitch',
    icon: '↕️',
    amounts: choices([12, 7, 5, 4, 3, 2, 1, -1, -2, -3, -4, -5, -7, -12], (n) => t('sound-editor.changes.semitones', { n: signed(n) })),
  },
  { name: 'pauses', how: 'pauses', icon: '⏩', amounts: choices([-60, -50, -40, -30], (n) => `${signed(n)} dB`) },
  { name: 'tune', how: 'tune', icon: '🎤', amounts: choices([0.25, 0.5, 0.75, 1], (n) => `${n * 100} %`) },
  { name: 'denoise', how: 'denoise', icon: '🧹', amounts: choices([6, 9, 12, 18, 24, 30], (n) => `−${n} dB`) },
  REVERSE,
]);
/** Simple mode: in words. */
const DENOISE = computed<Tool>(() => ({
  name: 'denoise',
  how: 'denoise',
  icon: '🧹',
  amounts: (
    [
      ['6', 'little'],
      ['12', 'normal'],
      ['24', 'strong'],
    ] as const
  ).map(([value, name]) => ({ value, label: t(`sound-editor.changes.${name}`) })),
}));

const shown = computed(() => (pro ? PRO.value : [...FADES, ...LEVELS, DENOISE.value, ...(more.value ? MORE : [])]));
/** The amount chosen for each tool. */
const chosen = shallowRef<Record<string, string>>({
  gain: '3',
  normalise: '-1',
  tempo: '90',
  pitch: '1',
  pauses: '-50',
  tune: '1',
  denoise: '12',
});
// chosen in the other mode, and not on offer in this one: the middle
const amountOf = ({ name, amounts }: Tool) => (amounts!.some((a) => a.value === chosen.value[name]) ? chosen.value[name]! : '12');
const use = (tool: Tool) => emit('change', tool.how, tool.amounts ? Number(amountOf(tool)) : tool.amount);
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <div v-for="tool in shown" :key="tool.name" class="flex items-center gap-1">
      <TwButton size="sm" :disabled="disabled" :data-testid="`sound-${tool.name}`" @click="use(tool)">
        <span aria-hidden="true">{{ tool.icon }}</span> {{ t(`sound-editor.changes.${tool.name}`) }}
      </TwButton>
      <TwSelect
        v-if="tool.amounts"
        size="sm"
        :model-value="amountOf(tool)"
        :options="tool.amounts"
        :label="t('sound-editor.changes.amount', { tool: t(`sound-editor.changes.${tool.name}`) })"
        :data-testid="`sound-${tool.name}-amount`"
        @update:model-value="chosen = { ...chosen, [tool.name]: $event }"
      />
    </div>
    <TwButton v-if="!pro" size="sm" variant="ghost" :aria-expanded="more" data-testid="sound-more" @click="more = !more">
      {{ t(`sound-editor.changes.${more ? 'less' : 'more'}`) }}
    </TwButton>
  </div>
</template>
