<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwMenu, TwMenuItem } from '@/shared/ui';
import { NAV_ITEMS } from './navItems';

const { t } = useI18n();
</script>

<template>
  <nav class="hidden shrink-0 whitespace-nowrap sm:block" :aria-label="t('nav.mainNav')">
    <TwMenu direction="horizontal">
      <TwMenuItem v-for="item in NAV_ITEMS" :key="item.to" :to="item.to" :data-testid="item.testId">
        {{ t(item.label) }}
      </TwMenuItem>
    </TwMenu>
  </nav>
</template>
