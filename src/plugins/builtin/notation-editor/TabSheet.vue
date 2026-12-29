<script setup lang="ts">
import type { PluginContext, Project } from '@/plugin-api';
import { cursorAt, placeOf, type Drawn } from './place';
import Sheet from './Sheet.vue';
import type { Cursor } from './tabEdit';

/** The tab with its cursor. A tap says which beat and string was meant. */
const { strings, cursor, playing } = defineProps<{
  ctx: PluginContext;
  /** A song of only this tab, from its first bar. */
  song: Project;
  strings: number;
  cursor: Cursor;
  /** The beat that sounds now. */
  playing?: Cursor;
}>();
const emit = defineEmits<{ tap: [cursor: Cursor]; failed: [] }>();

function tap(drawn: Drawn, x: number, y: number): void {
  const at = cursorAt(drawn, x, y, strings);
  if (at) {
    emit('tap', at);
  }
}
</script>

<template>
  <Sheet
    :ctx="ctx"
    :song="song"
    profile="Tab"
    :cursor="(drawn: Drawn) => placeOf(drawn, cursor, strings)"
    :sounding="(drawn: Drawn) => playing && placeOf(drawn, playing, strings)"
    @tap="tap"
    @failed="emit('failed')"
  />
</template>
