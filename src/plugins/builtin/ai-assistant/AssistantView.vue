<script setup lang="ts">
import { computed, shallowRef, type ShallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwCard, TwPageHeader } from '@/shared/ui';
import { providerInfo, type AiConfig } from './providers';
import AiWizard from './wizard/AiWizard.vue';

/** The AI assistant's page: which local model it uses, and the set-up wizard to choose or change it. */
const { config } = defineProps<{ config: ShallowRef<AiConfig> }>();
const { t } = useI18n();

const wizard = shallowRef(false);
const provider = computed(() => t(providerInfo(config.value.provider).name));
</script>

<template>
  <section class="mx-auto max-w-3xl space-y-6" data-testid="ai-assistant">
    <TwPageHeader :title="t('ai-assistant.page.title')" :subtitle="t('ai-assistant.page.subtitle')" />
    <TwCard data-testid="ai-status">
      <template v-if="config.value.configured">
        <h2 class="font-display text-lg font-semibold">{{ t('ai-assistant.page.ready') }}</h2>
        <p>{{ t('ai-assistant.page.uses', { provider, model: config.value.model }) }}</p>
        <div>
          <TwButton data-testid="ai-settings" @click="wizard = true">{{ t('ai-assistant.page.settings') }}</TwButton>
        </div>
      </template>
      <template v-else>
        <h2 class="font-display text-lg font-semibold">{{ t('ai-assistant.page.notSetUp') }}</h2>
        <p class="opacity-80">{{ t('ai-assistant.page.notSetUpText') }}</p>
        <div>
          <TwButton variant="primary" data-testid="ai-set-up" @click="wizard = true">{{ t('ai-assistant.page.setUp') }}</TwButton>
        </div>
      </template>
    </TwCard>
    <!-- Mounted only while open: each opening starts from the saved settings. -->
    <AiWizard v-if="wizard" v-model:open="wizard" :config="config" />
  </section>
</template>
