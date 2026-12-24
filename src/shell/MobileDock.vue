<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwDock, type DockItem } from '@/shared/ui';
import { cornerItems } from './cornerItems';
import { useNavItems } from './navItems';

/** Bottom navigation on phones, with room at its end for a corner item; the header shows the same items from `sm` up. */
const { t } = useI18n();
const navItems = useNavItems();

const items = computed<DockItem[]>(() =>
  navItems.value.map((item) => ({ to: item.to, icon: item.icon, label: t(item.label), testId: `dock-${item.testId}` })),
);
</script>

<template>
  <TwDock class="sm:hidden" :class="{ 'pe-20': cornerItems.length }" :items="items" :label="t('nav.mainNav')" />
</template>
