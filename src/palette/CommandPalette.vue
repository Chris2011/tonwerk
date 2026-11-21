<script setup lang="ts">
import { shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useServices } from '@/app/services';
import { useCommandSearch } from './useCommandSearch';
import { TwDialog, TwInput, TwShortcut, TwMenu, TwMenuItem } from '@/shared/ui';

const { t } = useI18n();
const { commands, paletteOpen: open, run } = useServices();
const query = shallowRef('');
const selected = shallowRef(0);
const { hits, refresh } = useCommandSearch(commands, query);

watch(open, (isOpen) => {
  if (isOpen) {
    query.value = '';
    refresh();
  }
});
watch(query, () => (selected.value = 0));

async function runAt(index: number) {
  const hit = hits.value[index];
  if (!hit) {
    return;
  }
  open.value = false;
  await run(hit.id);
}

function move(step: number) {
  const last = hits.value.length - 1;
  selected.value = Math.min(Math.max(selected.value + step, 0), Math.max(last, 0));
}
</script>

<template>
  <TwDialog v-model:open="open" :label="t('palette.title')" :close-label="t('nav.close')" data-testid="palette">
    <TwInput
      v-if="open"
      v-model="query"
      variant="bare"
      autofocus
      :placeholder="t('palette.placeholder')"
      role="combobox"
      aria-expanded="true"
      aria-controls="palette-list"
      :aria-activedescendant="hits[selected] ? `palette-${hits[selected].id}` : undefined"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter.prevent="runAt(selected)"
    />
    <TwMenu id="palette-list" role="listbox" class="max-h-[50vh] overflow-y-auto p-2">
      <TwMenuItem
        v-for="(hit, i) in hits"
        :id="`palette-${hit.id}`"
        :key="hit.id"
        role="option"
        :aria-selected="i === selected"
        :active="i === selected"
        @mouseenter="selected = i"
        @select="runAt(i)"
      >
        <span v-if="hit.category" class="w-24 shrink-0 text-sm opacity-60">{{ hit.category }}</span>
        <span class="flex-1 text-left">{{ hit.title }}</span>
        <TwShortcut v-if="hit.keys">{{ hit.keys }}</TwShortcut>
      </TwMenuItem>
      <li v-if="!hits.length" class="px-3 py-6 text-center opacity-60">{{ t('palette.empty') }}</li>
    </TwMenu>
    <p class="border-t border-base-300 px-5 py-2 text-xs opacity-60">{{ t('palette.hint') }}</p>
  </TwDialog>
</template>
