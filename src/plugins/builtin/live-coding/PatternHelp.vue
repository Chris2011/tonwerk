<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { PARTS } from './program';

/** What can be typed, each sign with its meaning; `all` with those for the practised. */
const { all } = defineProps<{ all: boolean }>();
const { t } = useI18n();

const SIMPLE = {
  steps: 'drums: kick snare',
  notes: 'c d e f g a b',
  octave: "c' c,",
  chord: '"Am"',
  rest: 'r',
  group: '[kick kick]',
  bar: '|',
};
const PRO = {
  hold: '_',
  together: '(c e g)',
  turn: '<c f>',
  times: 'hihat*8',
  spread: 'kick(3,8)',
  speed: '.fast 2 .slow 2',
  move: '.up 12 .down 12',
  volume: '.volume 60',
  reverse: '.reverse',
  every: '.every 4 reverse',
  remark: '// …',
};
const signs = computed(() => ({ ...SIMPLE, ...(all && PRO) }));
</script>

<template>
  <div class="space-y-2 text-sm" data-testid="live-help">
    <p>
      {{ t('live-coding.help.parts') }}
      <template v-for="(part, id, i) in PARTS" :key="id"
        >{{ i ? ', ' : '' }}{{ part.icon }} <code>{{ id }}</code></template
      >
    </p>
    <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
      <template v-for="(sign, id) in signs" :key="id">
        <dt>
          <code>{{ sign }}</code>
        </dt>
        <dd class="opacity-70">{{ t(`live-coding.help.${id}`) }}</dd>
      </template>
    </dl>
    <p class="hidden opacity-70 pointer-fine:block">{{ t('typing.keys') }}</p>
  </div>
</template>
