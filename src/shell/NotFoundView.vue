<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';

const { t } = useI18n();
</script>

<template>
  <section class="py-16 text-center">
    <p class="text-6xl" aria-hidden="true">🎸</p>
    <h1 class="mt-4 font-display text-3xl font-semibold">{{ t('notFound.title') }}</h1>
    <TwButton to="/" variant="primary" class="mt-6">{{ t('notFound.back') }}</TwButton>
  </section>
</template>
