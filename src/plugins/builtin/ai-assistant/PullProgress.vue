<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { AppError } from '@/plugin-api';
import { TwProgress } from '@/shared/ui';
import type { PullProgress } from './providers';

/** One model download: bar, status, bytes, speed and time left – or why it failed. */
const { progress } = defineProps<{ progress: PullProgress & { error?: AppError } }>();
const { t, n } = useI18n();

const bytes = (value: number) =>
  value >= 1e9
    ? `${n(value / 1e9, { maximumFractionDigits: 2 })} GB`
    : value >= 1e6
      ? `${n(value / 1e6, { maximumFractionDigits: 1 })} MB`
      : `${Math.round(value / 1e3)} kB`;
function timeLeft(seconds: number | null): string {
  if (seconds == null || !Number.isFinite(seconds)) {
    return t('ai-assistant.eta.unknown');
  }
  if (seconds < 60) {
    return t('ai-assistant.eta.seconds', { seconds: Math.max(1, Math.round(seconds)) });
  }
  const minutes = Math.floor(seconds / 60);
  return minutes < 60
    ? t('ai-assistant.eta.minutes', { minutes, seconds: Math.round(seconds % 60) })
    : t('ai-assistant.eta.hours', { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
}
</script>

<template>
  <div data-testid="ai-pull-progress">
    <p v-if="progress.error" class="text-sm text-error" role="alert">{{ t(`errors.${progress.error.code}`, progress.error.params) }}</p>
    <template v-else>
      <TwProgress :value="progress.share" :max="1" :label="t(progress.status)" />
      <div class="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums opacity-80">
        <span>{{ t(progress.status) }}</span>
        <span v-if="progress.total">{{ bytes(progress.completed) }} / {{ bytes(progress.total) }}</span>
        <span v-if="progress.phase === 'download' && progress.speed > 0">{{ bytes(progress.speed) }}/s</span>
        <span v-if="progress.phase === 'download'">{{ timeLeft(progress.eta) }}</span>
      </div>
    </template>
  </div>
</template>
