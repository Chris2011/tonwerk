<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwIconButton, TwSelect, TwToggle } from '@/shared/ui';
import { GRIDS, type Grid } from '@/plugin-api';
import { ZOOMS } from './arrange';

/** Above the tracks: zoom, grid, and what can be done with the chosen clip. */
const zoom = defineModel<number>('zoom', { required: true });
const grid = defineModel<Grid>('grid', { required: true });
/** `follows`: pro mode, a recording chosen – whether it follows the tempo; undefined hides the switch. */
/** `loops`: pro mode, a clip chosen that can be kept as a loop. */
/** `tab`: the chosen notes are a tab to edit, or notes for a staff. */
const { chosen, canSplit, notes, tab, follows, loops } = defineProps<{
  chosen: boolean;
  canSplit: boolean;
  notes?: boolean;
  tab?: 'edit' | 'make';
  follows?: boolean;
  loops?: boolean;
}>();
const emit = defineEmits<{ split: []; copy: []; remove: []; notes: []; tab: []; follow: [on: boolean]; loop: [] }>();
const { t } = useI18n();

const grids = computed(() => GRIDS.map((value) => ({ value, label: t(`studio.arrange.grid.${value}`) })));
</script>

<template>
  <div class="flex min-h-10 flex-wrap items-center gap-2">
    <TwIconButton size="sm" :label="t('studio.arrange.zoomOut')" :disabled="zoom === 0" data-testid="studio-zoom-out" @click="zoom--"
      >−</TwIconButton
    >
    <TwIconButton
      size="sm"
      :label="t('studio.arrange.zoomIn')"
      :disabled="zoom === ZOOMS.length - 1"
      data-testid="studio-zoom-in"
      @click="zoom++"
      >+</TwIconButton
    >
    <TwSelect v-model="grid" size="sm" :options="grids" :label="t('studio.arrange.gridLabel')" data-testid="studio-grid" />
    <div v-if="chosen" class="flex flex-wrap gap-2 sm:ms-auto" data-testid="studio-clip-tools">
      <TwButton v-if="tab" size="sm" :variant="tab === 'edit' ? 'primary' : 'outline'" data-testid="studio-clip-tab" @click="emit('tab')">{{
        t(tab === 'edit' ? 'studio.arrange.editTab' : 'studio.arrange.makeTab')
      }}</TwButton>
      <TwButton
        v-if="notes"
        size="sm"
        :variant="tab === 'edit' ? 'outline' : 'primary'"
        data-testid="studio-clip-notes"
        @click="emit('notes')"
        >{{ t('studio.arrange.editNotes') }}</TwButton
      >
      <TwButton
        v-else
        size="sm"
        variant="outline"
        :disabled="!canSplit"
        :title="t('studio.arrange.splitHint')"
        data-testid="studio-clip-split"
        @click="emit('split')"
        >{{ t('studio.arrange.split') }}</TwButton
      >
      <TwButton size="sm" variant="outline" data-testid="studio-clip-copy" @click="emit('copy')">{{ t('studio.arrange.copy') }}</TwButton>
      <TwButton size="sm" variant="outline" data-testid="studio-clip-delete" @click="emit('remove')">{{
        t('studio.arrange.delete')
      }}</TwButton>
      <TwButton v-if="loops" size="sm" variant="outline" data-testid="studio-clip-loop" @click="emit('loop')">{{
        t('studio.arrange.keepLoop')
      }}</TwButton>
      <TwToggle
        v-if="follows !== undefined"
        :model-value="follows"
        :label="t('studio.arrange.followsTempo')"
        data-testid="studio-clip-follows"
        @update:model-value="emit('follow', $event)"
      />
    </div>
  </div>
</template>
