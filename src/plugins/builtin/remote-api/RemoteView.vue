<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwAlert, TwBadge, TwButton, TwCard, TwPageHeader } from '@/shared/ui';
import type { ActivityLog } from './activity';

/**
 * The remote control panel: whether this tab receives the requests (and a button to make it so), the links to Swagger
 * UI and the OpenAPI description, an example call, and every request this tab ran – newest first.
 */
const { activity, hello, connected } = defineProps<{ activity: ActivityLog; hello: () => void; connected: boolean }>();
const { t, locale } = useI18n();

const time = (at: number) => new Date(at).toLocaleTimeString(locale.value);
/** "curl/8.4.0" stays, a browser's long User-Agent is cut to its first word. */
const callerOf = (caller: string) => caller.split(' ')[0]!.slice(0, 40);
const STATES = {
  true: { tone: 'success', text: 'remote-api.page.receiving' },
  false: { tone: 'info', text: 'remote-api.page.notReceiving' },
} as const;
const RESULTS = { true: 'text-success', false: 'text-error' } as const;
const example = `curl -X POST -H "Content-Type: application/json" -d '{"bpm":120}' ${location.origin}/api/commands/metronome-ui.setTempo`;
</script>

<template>
  <section class="mx-auto max-w-3xl space-y-6" data-testid="remote-panel">
    <TwPageHeader :title="t('remote-api.page.title')" :subtitle="t('remote-api.page.subtitle')" />
    <TwAlert v-if="!connected" tone="info">{{ t('remote-api.page.devOnly') }}</TwAlert>
    <template v-else>
      <TwAlert :tone="STATES[`${activity.receiving.value}`].tone" data-testid="remote-receiving">
        {{ t(STATES[`${activity.receiving.value}`].text) }}
        <template v-if="!activity.receiving.value" #actions>
          <TwButton size="sm" variant="primary" data-testid="remote-use-tab" @click="hello">{{ t('remote-api.page.useTab') }}</TwButton>
        </template>
      </TwAlert>

      <TwCard>
        <h2 class="font-display text-lg font-semibold">{{ t('remote-api.page.docs') }}</h2>
        <p class="text-sm opacity-70">{{ t('remote-api.page.docsText') }}</p>
        <div class="flex flex-wrap gap-2">
          <TwButton variant="primary" size="sm" href="/api/docs" target="_blank" data-testid="remote-swagger">Swagger UI</TwButton>
          <TwButton size="sm" href="/api/openapi.json" target="_blank">{{ t('remote-api.page.openApi') }}</TwButton>
        </div>
        <pre class="overflow-x-auto rounded-box bg-base-200 p-3 text-xs"><code>{{ example }}</code></pre>
      </TwCard>

      <TwCard>
        <h2 class="font-display text-lg font-semibold">{{ t('remote-api.page.activity') }}</h2>
        <p v-if="!activity.entries.length" class="text-sm opacity-70" data-testid="remote-activity-empty">
          {{ t('remote-api.page.noActivity') }}
        </p>
        <ul v-else class="divide-y divide-base-300" data-testid="remote-activity">
          <li
            v-for="entry in activity.entries"
            :key="entry.at + entry.command"
            class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"
          >
            <span class="w-20 tabular-nums opacity-70">{{ time(entry.at) }}</span>
            <code class="min-w-0 grow truncate">{{ entry.command }}</code>
            <TwBadge>{{ callerOf(entry.caller) }}</TwBadge>
            <span :class="RESULTS[`${entry.ok}`]">{{ entry.ok ? t('remote-api.page.ok') : entry.code }}</span>
            <span class="w-14 text-right tabular-nums opacity-70">{{ entry.ms }} ms</span>
          </li>
        </ul>
      </TwCard>
    </template>
  </section>
</template>
