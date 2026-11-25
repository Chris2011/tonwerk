<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { tr } from '@/shared/i18n/i18n';
import type { HomeTile } from './homeTiles';
import { TwCardButton } from '@/shared/ui';

const { tile } = defineProps<{ tile: HomeTile }>();
const emit = defineEmits<{ open: [tile: HomeTile] }>();
const { t } = useI18n();

const meta = computed(() =>
  tile.comingSoon ? `${t('home.comingSoon')} · ${t('home.phase', { phase: tile.comingSoon.phase })}` : undefined,
);
// Tiles with a route are real links (open in new tab, etc.); the others are buttons.
const link = computed(() => (tile.comingSoon ? undefined : tile.to));
</script>

<template>
  <TwCardButton
    class="h-full min-h-36"
    :icon="tile.icon"
    :title="tr(tile.title)"
    :description="tile.description ? tr(tile.description) : undefined"
    :meta="meta"
    :accent="tile.color ?? 'var(--color-primary)'"
    :muted="!!tile.comingSoon"
    :progress="tile.progress"
    :data-testid="`tile-${tile.id}`"
    :to="link"
    @click="link || emit('open', tile)"
  />
</template>
