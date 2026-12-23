<script setup lang="ts">
import { computed } from 'vue';
import { byOrder } from '@/shared/contributions';
import { cornerItems } from './cornerItems';

/** The plugins' corner items: on phones at the end of the dock, from `sm` up bottom right. The space around lets clicks through. */
const items = computed(() => byOrder(cornerItems));
</script>

<template>
  <div
    v-if="items.length"
    class="pointer-events-none fixed right-1 bottom-[env(safe-area-inset-bottom)] z-40 flex flex-col items-end gap-2 sm:right-4 sm:bottom-4 sm:z-20"
  >
    <div v-for="item in items" :key="item.id" class="pointer-events-auto">
      <component :is="item.component" v-bind="item.props" />
    </div>
  </div>
</template>
