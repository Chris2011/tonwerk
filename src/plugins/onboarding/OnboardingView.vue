<script setup lang="ts">
import { computed, shallowRef, type Component } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwCard, TwPageHeader } from '@/shared/ui';
import { usesMicrophone, type Answers } from './answers';
import ConnectStep from './ConnectStep.vue';
import DoneStep from './DoneStep.vue';
import ExperienceStep from './ExperienceStep.vue';
import InstrumentStep from './InstrumentStep.vue';
import LatencyStep from './LatencyStep.vue';
import type { Onboarding } from './onboarding';
import WelcomeStep from './WelcomeStep.vue';

/** The assistant: one question per page, back and next, a progress bar; leaving a step applies its answer. */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();

interface Step {
  id: string;
  component: Component;
  /** Runs on "Next", e.g. switches the mode. */
  leave?: () => Promise<void>;
  /** Only shown for these answers (default: always). */
  when?: (answers: Answers) => boolean;
}
const STEPS: Step[] = [
  { id: 'welcome', component: WelcomeStep },
  { id: 'experience', component: ExperienceStep, leave: onboarding.applyMode },
  { id: 'instrument', component: InstrumentStep, leave: onboarding.applyPackages },
  { id: 'connect', component: ConnectStep, when: usesMicrophone },
  { id: 'latency', component: LatencyStep, when: usesMicrophone },
  { id: 'done', component: DoneStep, leave: onboarding.finish },
];

// Steps ahead follow the answers: no instrument, no microphone test.
const steps = computed(() => STEPS.filter((s) => s.when?.(onboarding.answers.value) ?? true));
const index = shallowRef(0);
const step = computed(() => steps.value[index.value]!);
const busy = shallowRef(false);
const progress = computed(() => `${((index.value + 1) / steps.value.length) * 100}%`);
const NEXT_LABELS = { true: 'onboarding.finish', false: 'onboarding.next' } as const;
const nextLabel = computed(() => t(NEXT_LABELS[`${index.value === steps.value.length - 1}`]));

async function next(): Promise<void> {
  busy.value = true;
  await step.value.leave?.();
  busy.value = false;
  index.value = Math.min(index.value + 1, steps.value.length - 1);
}
</script>

<template>
  <section class="mx-auto max-w-2xl" data-testid="onboarding">
    <!-- Room for the longest title and text, so the steps below do not move from step to step. -->
    <div class="min-h-44 sm:min-h-28">
      <TwPageHeader :title="t(`onboarding.steps.${step.id}.title`)" :subtitle="t(`onboarding.steps.${step.id}.text`)" />
    </div>
    <p class="mb-2 text-sm opacity-70" data-testid="onboarding-progress">
      {{ t('onboarding.progress', { step: index + 1, steps: steps.length }) }}
    </p>
    <div class="mb-4 h-1.5 overflow-hidden rounded-full bg-base-300" aria-hidden="true">
      <div class="h-full bg-primary transition-[width]" :style="{ width: progress }" />
    </div>
    <TwCard>
      <!-- Tall enough for the biggest step, so the buttons below stay put. -->
      <div class="min-h-124 sm:min-h-100">
        <component :is="step.component" :onboarding="onboarding" />
      </div>
      <div class="flex items-center justify-between gap-3 border-t border-base-300 pt-4">
        <TwButton variant="ghost" :disabled="index === 0 || busy" data-testid="onboarding-back" @click="index--">
          {{ t('onboarding.back') }}
        </TwButton>
        <div class="flex gap-2">
          <TwButton variant="ghost" :disabled="busy" data-testid="onboarding-skip" @click="onboarding.finish()">
            {{ t('onboarding.skip') }}
          </TwButton>
          <TwButton variant="primary" :disabled="busy" data-testid="onboarding-next" @click="next">{{ nextLabel }}</TwButton>
        </div>
      </div>
    </TwCard>
  </section>
</template>
