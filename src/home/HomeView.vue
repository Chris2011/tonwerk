<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import HomeTileCard from './HomeTileCard.vue';
import { useHomeTiles } from './useHomeTiles';
import { TwPageHeader } from '@/shared/ui';

const { t } = useI18n();
const { tiles, open } = useHomeTiles();
</script>

<template>
  <section>
    <TwPageHeader :title="t('home.greeting')" :subtitle="t('home.subtitle')" />
    <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="home-tiles">
      <li v-for="tile in tiles" :key="tile.id">
        <HomeTileCard :tile="tile" @open="open" />
      </li>
    </ul>
  </section>
</template>
