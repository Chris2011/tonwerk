<script setup lang="ts">
import type { PluginContext, Project } from '@/plugin-api';
import Sheet from './Sheet.vue';
import type { Spot } from './staffEdit';
import { spotOf, tapAt, type DrawnStaff, type Tapped } from './staffPlace';

/** The staff with its cursor. A tap says which time and which line was meant. */
const { cursor, staff, position, ticks, between } = defineProps<{
  ctx: PluginContext;
  /** A song of only this part, from its first bar. */
  song: Project;
  cursor: Spot;
  /** The staff the cursor is on: 0, or 1 for the lower one of a piano. */
  staff: number;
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
/** The time that sounds, through both staves of a piano. */
function sounding(drawn: DrawnStaff) {
  const [upper, lower] = position === undefined ? [] : [spotOf(drawn, position), spotOf(drawn, position, undefined, 1)];
  return upper && lower && lower.top > upper.top ? { ...upper, height: lower.top + lower.height - upper.top } : upper;
}
</script>

<template>
  <Sheet
    :ctx="ctx"
    :song="song"
    profile="Score"
    :cursor="(drawn: DrawnStaff) => spotOf(drawn, cursor.tick, cursor.pitch, staff)"
    :sounding="sounding"
    @tap="tap"
    @failed="emit('failed')"
  />
</template>
