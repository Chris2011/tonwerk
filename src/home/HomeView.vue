<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import HomeStartCard from './HomeStartCard.vue';
import HomeTileCard from './HomeTileCard.vue';
import { useHomeTiles } from './useHomeTiles';
import { TwButton, TwPageHeader } from '@/shared/ui';

const { t } = useI18n();
const { main, more, moreAsked, moreShown, pro, open } = useHomeTiles();
</script>

<template>
  <section>
    <TwPageHeader :title="t('home.greeting')" :subtitle="t('home.subtitle')" />
    <HomeStartCard />
    <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="home-tiles">
      <li v-for="tile in main" :key="tile.id">
        <HomeTileCard :tile="tile" @open="open" />
      </li>
    </ul>
    <template v-if="more.length">
      <h2 v-if="pro" class="mt-8 font-display text-xl font-semibold">{{ t('home.more') }}</h2>
      <TwButton v-else class="mt-6" :aria-expanded="moreShown" data-testid="home-more" @click="moreAsked = !moreAsked">
        {{ t(moreShown ? 'home.less' : 'home.more') }}
      </TwButton>
      <ul v-if="moreShown" class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="home-more-tiles">
        <li v-for="tile in more" :key="tile.id">
          <HomeTileCard :tile="tile" @open="open" />
        </li>
      </ul>
    </template>
  </section>
</template>
