<script setup lang="ts">
import { useClipboard } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import { APP_URL, installAddress, installLink, type CatalogPlugin } from './catalog';

/**
 * Installs a plugin: copies its address – to paste in Tonwerk under Plugins › "Plugin from an address" – or, when the
 * portal knows the app's address, opens the app with it.
 */
const { plugin, size = 'sm' } = defineProps<{ plugin: CatalogPlugin; size?: 'sm' | 'md' }>();
const { t } = useI18n();
const { copy, copied } = useClipboard({ legacy: true });
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <TwButton v-if="APP_URL" variant="primary" :size="size" :href="installLink(plugin)" data-testid="portal-install">
      {{ t('portal.install.open') }}
    </TwButton>
    <TwButton :variant="APP_URL ? 'outline' : 'primary'" :size="size" data-testid="portal-copy" @click="copy(installAddress(plugin))">
      {{ copied ? t('portal.install.copied') : t('portal.install.copy') }}
    </TwButton>
  </div>
</template>
