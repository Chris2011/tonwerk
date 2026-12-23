<script setup lang="ts">
import { computed, shallowRef, type Component } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwCard, TwPageHeader } from '@/shared/ui';
import ChordStep from './ChordStep.vue';
import ConnectStep from './ConnectStep.vue';
import DoneStep from './DoneStep.vue';
import ExperienceStep from './ExperienceStep.vue';
import InstrumentStep from './InstrumentStep.vue';
import LatencyStep from './LatencyStep.vue';
import type { Onboarding } from './onboarding';
import OnboardingProgress from './OnboardingProgress.vue';
import type { StepId } from './steps';
import TuneStep from './TuneStep.vue';
import WelcomeStep from './WelcomeStep.vue';

/**
 * The assistant: one question per page, back and next, "Question 2 of 3" with a bar. The step reached is kept, so
 * "Later" can leave any time and the assistant opens there again. Leaving a step applies its answer;
 * the last page has a first action of its own, so its "Next" only leads home.
 */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();

const COMPONENTS: Record<StepId, Component> = {
  welcome: WelcomeStep,
  experience: ExperienceStep,
  instrument: InstrumentStep,
  connect: ConnectStep,
  latency: LatencyStep,
  tune: TuneStep,
  chord: ChordStep,
  done: DoneStep,
};
/** Runs on "Next", e.g. switches the mode; the last one finishes. */
const LEAVE: Partial<Record<StepId, () => Promise<void>>> = {
  experience: onboarding.applyMode,
  instrument: onboarding.applyPackages,
  done: () => onboarding.finish(),
};

const step = onboarding.current;
const busy = shallowRef(false);
const NEXT = {
  true: { label: 'onboarding.home.go', variant: 'ghost' },
  false: { label: 'onboarding.next', variant: 'primary' },
} as const;
const nextLook = computed(() => NEXT[`${step.value === 'done'}`]);

async function next(): Promise<void> {
  busy.value = true;
  const leaving = step.value;
  await LEAVE[leaving]?.();
  busy.value = false;
  if (leaving !== 'done') {
    onboarding.next();
  }
}
</script>

<template>
  <section class="mx-auto max-w-2xl" data-testid="onboarding">
    <!-- Room for the longest title and text, so the steps below do not move from step to step. -->
    <div class="min-h-44 sm:min-h-28">
      <TwPageHeader :title="t(`onboarding.steps.${step}.title`)" :subtitle="t(`onboarding.steps.${step}.text`)" />
    </div>
    <OnboardingProgress :onboarding="onboarding" class="mb-4" />
    <TwCard>
      <!-- Tall enough for most steps, so the buttons below stay put where the screen has room for all of it. -->
      <div class="min-h-124">
        <component :is="COMPONENTS[step]" :onboarding="onboarding" />
      </div>
    </TwCard>
    <!-- Always in sight: at the bottom of the screen, on phones above the navigation bar; the right end is Taktilo's. -->
    <div
      class="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-2 bg-base-200 py-3 pr-20 sm:bottom-0 lg:pr-0"
    >
      <TwButton variant="ghost" :disabled="onboarding.index.value === 0 || busy" data-testid="onboarding-back" @click="onboarding.back()">
        {{ t('onboarding.back') }}
      </TwButton>
      <div class="flex gap-2">
        <TwButton v-if="step !== 'done'" variant="ghost" :disabled="busy" data-testid="onboarding-later" @click="onboarding.pause()">
          {{ t('onboarding.later') }}
        </TwButton>
        <TwButton :variant="nextLook.variant" :disabled="busy" data-testid="onboarding-next" @click="next">{{
          t(nextLook.label)
        }}</TwButton>
      </div>
    </div>
  </section>
</template>
