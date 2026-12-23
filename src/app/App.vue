<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import HelpDialog from '@/help/HelpDialog.vue';
import CommandPalette from '@/palette/CommandPalette.vue';
import AppHeader from '@/shell/AppHeader.vue';
import CornerItems from '@/shell/CornerItems.vue';
import MobileDock from '@/shell/MobileDock.vue';
import ToastHost from '@/toast/ToastHost.vue';
import TourOverlay from '@/tours/TourOverlay.vue';
import UpdateBanner from '@/pwa/UpdateBanner.vue';
import { TwButton } from '@/shared/ui';
import { cornerItems } from '@/shell/cornerItems';
import { computed } from 'vue';

const { t } = useI18n();
// With something in the corner (80 px, on phones it sits in the dock) the page keeps its right edge free, as far as the
// margin beside it is not wide enough: so nothing to tap ever lies under it.
const EDGE = { true: 'sm:pe-[max(1.5rem,calc(6.5rem-max(0px,(100vw-72rem)/2)))]', false: 'sm:pe-6' } as const;
const edge = computed(() => EDGE[`${cornerItems.length > 0}`]);
</script>

<template>
  <TwButton href="#main" variant="primary" class="fixed top-2 left-2 z-50 -translate-y-24 focus:translate-y-0">
    {{ t('nav.skipToContent') }}
  </TwButton>
  <div class="flex min-h-dvh flex-col">
    <AppHeader />
    <main id="main" tabindex="-1" class="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:ps-6 sm:pb-16" :class="edge">
      <RouterView />
    </main>
    <MobileDock />
    <CornerItems />
    <CommandPalette />
    <HelpDialog />
    <TourOverlay />
    <ToastHost />
    <UpdateBanner />
  </div>
</template>
