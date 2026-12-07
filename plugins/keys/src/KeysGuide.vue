<script setup lang="ts">
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwBadge, TwButton, TwCard, TwProgress } from '@/shared/ui';
import { GUIDE_STEPS, NEW_GUIDE, type GuideProgress, type GuideState } from './guide';

/**
 * The guide to try it out: one small task at a time, ticked off as soon as it is done on the page. "Show me" scrolls
 * to where it happens; it can be hidden and started again.
 */
const { state } = defineProps<{ state: GuideState }>();
const progress = defineModel<GuideProgress>({ required: true });
const emit = defineEmits<{ show: [target: string] }>();
const { t } = useI18n();

const step = computed(() => GUIDE_STEPS[progress.value.step]);
const finished = computed(() => progress.value.step >= GUIDE_STEPS.length);
const isDone = computed(() => !!step.value && progress.value.done.includes(step.value.id));
// a task counts once done, even when the page changes afterwards
watch(
  () => step.value && !isDone.value && step.value.done(state),
  (now) => {
    if (now) {
      progress.value = { ...progress.value, done: [...progress.value.done, step.value!.id] };
    }
  },
  { immediate: true },
);
const goTo = (index: number) => (progress.value = { ...progress.value, step: index });
const setHidden = (hidden: boolean) => (progress.value = { ...progress.value, hidden });
/** The task line's look, done or not. */
const TASK = {
  true: { icon: '✓', class: 'text-success' },
  false: { icon: '○', class: 'opacity-60' },
} as const;
</script>

<template>
  <TwButton v-if="progress.hidden" class="mb-6" data-testid="guide-start" @click="setHidden(false)">
    🧭 {{ t('keys.guide.start') }}
  </TwButton>
  <TwCard v-else as="section" class="mb-8 max-w-2xl" :aria-label="t('keys.guide.title')" data-testid="guide">
    <div class="flex items-center justify-between gap-3">
      <span class="text-sm font-semibold">
        🧭 {{ t('keys.guide.title') }}
        <span v-if="!finished" class="opacity-60">· {{ t('keys.guide.step', { n: progress.step + 1, of: GUIDE_STEPS.length }) }}</span>
      </span>
      <TwButton size="sm" variant="ghost" data-testid="guide-hide" @click="setHidden(true)">{{ t('keys.guide.hide') }}</TwButton>
    </div>
    <TwProgress :value="progress.done.length" :max="GUIDE_STEPS.length" :label="t('keys.guide.progress')" />

    <template v-if="step">
      <h3 class="font-display text-xl font-semibold" data-testid="guide-title">{{ t(`keys.guide.steps.${step.id}.title`) }}</h3>
      <p>{{ t(`keys.guide.steps.${step.id}.text`) }}</p>
      <p class="flex items-start gap-2 font-semibold" data-testid="guide-task" :data-done="isDone">
        <span :class="TASK[`${isDone}`].class" aria-hidden="true">{{ TASK[`${isDone}`].icon }}</span>
        <span>{{ t(`keys.guide.steps.${step.id}.task`) }}</span>
      </p>
      <div class="flex min-h-8 flex-wrap items-center gap-2">
        <TwButton v-if="progress.step > 0" size="sm" variant="ghost" data-testid="guide-back" @click="goTo(progress.step - 1)">
          {{ t('keys.guide.back') }}
        </TwButton>
        <TwButton size="sm" variant="ghost" data-testid="guide-show" @click="emit('show', step.target)">
          {{ t('keys.guide.show') }}
        </TwButton>
        <TwBadge v-if="isDone" tone="success" data-testid="guide-done">{{ t('keys.guide.done') }}</TwBadge>
        <TwButton
          size="sm"
          class="ms-auto"
          :variant="isDone ? 'primary' : 'ghost'"
          data-testid="guide-next"
          @click="goTo(progress.step + 1)"
        >
          {{ t(isDone ? 'keys.guide.next' : 'keys.guide.skip') }}
        </TwButton>
      </div>
    </template>
    <template v-else>
      <h3 class="font-display text-xl font-semibold" data-testid="guide-title">{{ t('keys.guide.finished.title') }}</h3>
      <p>{{ t('keys.guide.finished.text', { done: progress.done.length, of: GUIDE_STEPS.length }) }}</p>
      <div class="flex gap-2">
        <TwButton size="sm" data-testid="guide-again" @click="progress = { ...NEW_GUIDE }">{{ t('keys.guide.again') }}</TwButton>
      </div>
    </template>
  </TwCard>
</template>
