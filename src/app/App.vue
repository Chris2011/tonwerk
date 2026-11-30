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

const { t } = useI18n();
</script>

<template>
  <TwButton href="#main" variant="primary" class="fixed top-2 left-2 z-50 -translate-y-24 focus:translate-y-0">
    {{ t('nav.skipToContent') }}
  </TwButton>
  <div class="flex min-h-dvh flex-col">
    <AppHeader />
    <main id="main" tabindex="-1" class="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:px-6 sm:pb-16">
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
