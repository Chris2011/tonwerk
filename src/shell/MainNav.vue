<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwMenu, TwMenuItem } from '@/shared/ui';
import { useNavItems } from './navItems';

const { t } = useI18n();
const items = useNavItems();
</script>

<template>
  <nav class="hidden shrink-0 whitespace-nowrap sm:block" :aria-label="t('nav.mainNav')">
    <TwMenu direction="horizontal">
      <TwMenuItem v-for="item in items" :key="item.to" :to="item.to" :data-testid="item.testId">
        {{ t(item.label) }}
      </TwMenuItem>
    </TwMenu>
  </nav>
</template>
