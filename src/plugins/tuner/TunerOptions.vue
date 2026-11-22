<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwIconButton, TwSegmentedControl, TwToggle } from '@/shared/ui';
import TunerInput from './TunerInput.vue';
import { A4_RANGE, type useTuner } from './useTuner';

/**
 * The tuner's options behind the gear. Everyone gets the view choices; pro mode adds mode, display,
 * concert pitch and the input – beginners are not shown what they do not need.
 */
const { tuner, pro = false } = defineProps<{ tuner: ReturnType<typeof useTuner>; pro?: boolean }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();

const displays = computed(() => [
  { value: 'buttons' as const, label: t('tuner.display.buttons') },
  { value: 'headstock' as const, label: t('tuner.display.headstock') },
]);
const modes = computed(() => [
  { value: 'auto' as const, label: t('tuner.mode.auto'), title: t('tuner.mode.autoHint') },
  { value: 'manual' as const, label: t('tuner.mode.manual'), title: t('tuner.mode.manualHint') },
]);
const meters = computed(() => [
  { value: 'needle' as const, label: t('tuner.meter.needle') },
  { value: 'strobe' as const, label: t('tuner.meter.strobe') },
]);
const step = (delta: number) => (tuner.a4.value = Math.min(A4_RANGE.max, Math.max(A4_RANGE.min, tuner.a4.value + delta)));
</script>

<template>
  <div class="space-y-5 p-5" data-testid="tuner-options">
    <header class="flex items-center justify-between gap-3">
      <h2 class="font-display text-xl font-semibold">{{ t('tuner.options.title') }}</h2>
      <TwIconButton size="sm" :label="t('tuner.options.close')" @click="emit('close')">✕</TwIconButton>
    </header>

    <section class="space-y-3">
      <h3 class="text-sm font-medium opacity-70">{{ t('tuner.options.view') }}</h3>
      <TwSegmentedControl
        v-model="tuner.display.value"
        :options="displays"
        :label="t('tuner.display.label')"
        test-id-prefix="tuner-display"
      />
      <div class="flex flex-col gap-2">
        <TwToggle v-model="tuner.showScale.value" :label="t('tuner.scale.show')" data-testid="tuner-show-scale" />
        <TwToggle v-model="tuner.showTrace.value" :label="t('tuner.trace.show')" data-testid="tuner-show-trace" />
      </div>
    </section>

    <section v-if="pro" class="space-y-3" data-testid="tuner-options-pro">
      <h3 class="text-sm font-medium opacity-70">{{ t('tuner.options.pro') }}</h3>
      <div class="flex flex-wrap gap-2">
        <TwSegmentedControl v-model="tuner.mode.value" :options="modes" :label="t('tuner.mode.label')" test-id-prefix="tuner-mode" />
        <TwSegmentedControl v-model="tuner.meter.value" :options="meters" :label="t('tuner.meter.label')" test-id-prefix="tuner-meter" />
      </div>
      <div class="flex items-center gap-1" role="group" :aria-label="t('tuner.a4.label')">
        <span class="mr-2 text-sm">{{ t('tuner.a4.label') }}</span>
        <TwIconButton size="sm" :label="t('tuner.a4.lower')" :disabled="tuner.a4.value <= A4_RANGE.min" @click="step(-1)">−</TwIconButton>
        <span class="min-w-24 text-center text-sm tabular-nums" data-testid="tuner-a4">{{
          t('tuner.a4.value', { hz: tuner.a4.value })
        }}</span>
        <TwIconButton size="sm" :label="t('tuner.a4.raise')" :disabled="tuner.a4.value >= A4_RANGE.max" @click="step(1)">+</TwIconButton>
      </div>
      <TunerInput
        v-model:device-id="tuner.deviceId.value"
        v-model:channel="tuner.channel.value"
        :devices="tuner.devices.value"
        :channels="tuner.channels.value"
        class="justify-start"
      />
    </section>
    <p v-else class="text-sm opacity-70">{{ t('tuner.options.proHint') }}</p>
  </div>
</template>
