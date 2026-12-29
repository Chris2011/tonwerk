<script setup lang="ts">
import type { PluginContext, Project } from '@/plugin-api';
import Sheet from './Sheet.vue';
import type { Spot } from './staffEdit';
import { spotOf, tapAt, type DrawnStaff, type Tapped } from './staffPlace';

/** The staff with its cursor. A tap says which time and which line was meant. */
const { cursor, position, ticks, between } = defineProps<{
  ctx: PluginContext;
  /** A song of only this part, from its first bar. */
  song: Project;
  cursor: Spot;
  /** The time that sounds now. */
  position?: number;
  /** How far apart the places in silence are. */
  ticks: number;
  /** Drums: places between the notes too. */
  between?: boolean;
}>();
const emit = defineEmits<{ tap: [tapped: Tapped]; failed: [] }>();

function tap(drawn: DrawnStaff, x: number, y: number): void {
  const at = tapAt(drawn, x, y, ticks, between);
  if (at) {
    emit('tap', at);
  }
}
</script>

<template>
  <Sheet
    :ctx="ctx"
    :song="song"
    profile="Score"
    :cursor="(drawn: DrawnStaff) => spotOf(drawn, cursor.tick, cursor.pitch)"
    :sounding="(drawn: DrawnStaff) => (position === undefined ? undefined : spotOf(drawn, position))"
    @tap="tap"
    @failed="emit('failed')"
  />
</template>
