<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useServices } from '@/app/services';
import { TwAlert, TwButton } from '@/shared/ui';
import { updateReady } from './startPwa';

/** "A new version is ready": reload now, or later (it then comes with the next start). Over the page, so nothing moves. */
const { t } = useI18n();
const { run } = useServices();
const later = shallowRef(false);
</script>

<template>
  <div v-if="updateReady && !later" class="fixed inset-x-4 bottom-20 z-40 mx-auto max-w-md sm:bottom-6" data-testid="update-banner">
    <TwAlert icon="✨">
      {{ t('pwa.updateReady') }}
      <template #actions>
        <TwButton size="sm" @click="later = true">{{ t('pwa.later') }}</TwButton>
        <TwButton size="sm" variant="primary" data-testid="update-reload" @click="run('app.update')">{{ t('pwa.reload') }}</TwButton>
      </template>
    </TwAlert>
  </div>
</template>
