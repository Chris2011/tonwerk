<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { errorText, tr } from '@/shared/i18n/i18n';
import type { PluginInfo, PluginState } from './host';
import { TwBadge, TwButton, TwCard, TwIcon } from '@/shared/ui';
import pluginIcon from './plugin-icon.svg';

const { plugin, showDetails = false } = defineProps<{ plugin: PluginInfo; showDetails?: boolean }>();
const emit = defineEmits<{ toggle: [id: string, enabled: boolean]; remove: [id: string] }>();
const { t } = useI18n();

const STATE_TONE: Record<PluginState, 'success' | 'neutral' | 'error'> = {
  active: 'success',
  inactive: 'neutral',
  disabled: 'neutral',
  error: 'error',
};

const active = computed(() => plugin.state === 'active');
</script>

<template>
  <TwCard as="li" :data-testid="`plugin-${plugin.manifest.id}`">
    <div class="flex flex-wrap items-center gap-3">
      <TwIcon :src="plugin.manifest.icon ?? pluginIcon" size="lg" class="text-primary" />
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          <h3 class="font-medium">{{ tr(plugin.manifest.name) }}</h3>
          <TwBadge :tone="STATE_TONE[plugin.state]">{{ t(`plugins.state.${plugin.state}`) }}</TwBadge>
          <TwBadge :tone="plugin.manifest.builtin ? 'primary' : 'neutral'">{{
            t(plugin.manifest.builtin ? 'plugins.builtin' : 'plugins.installed')
          }}</TwBadge>
        </div>
        <p v-if="plugin.manifest.description" class="text-sm opacity-70">{{ tr(plugin.manifest.description) }}</p>
        <p v-if="showDetails" class="text-xs opacity-60">
          {{ plugin.manifest.id }} · {{ t('plugins.version', { version: plugin.manifest.version }) }}
        </p>
        <p v-if="plugin.error" class="mt-1 text-sm text-error">{{ errorText(plugin.error) }}</p>
      </div>
      <TwButton :variant="active ? 'default' : 'primary'" @click="emit('toggle', plugin.manifest.id, !active)">
        {{ active ? t('plugins.disable') : t('plugins.enable') }}
      </TwButton>
      <TwButton v-if="!plugin.manifest.builtin" variant="ghost" data-testid="plugin-remove" @click="emit('remove', plugin.manifest.id)">
        {{ t('plugins.remove') }}
      </TwButton>
    </div>
  </TwCard>
</template>
