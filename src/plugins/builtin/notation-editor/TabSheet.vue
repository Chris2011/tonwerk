<script setup lang="ts">
import type { PluginContext, Project } from '@/plugin-api';
import { cursorAt, placeOf, type Drawn } from './place';
import Sheet from './Sheet.vue';
import type { Cursor } from './tabEdit';

/** The tab with its cursor. A tap says which beat and string was meant. */
const { strings, cursor, voice, playing } = defineProps<{
  ctx: PluginContext;
  /** A song of only this tab, from its first bar. */
  song: Project;
  strings: number;
  cursor: Cursor;
  /** The voice one writes: 0 or 1. */
  voice: number;
  /** The beat that sounds now. */
  playing?: Cursor & { voice: number };
}>();
/** `other`: what was meant if it was the other voice, when that has a beat as near. */
const emit = defineEmits<{ tap: [cursor: Cursor, other?: Cursor]; failed: [] }>();
/** Notes of two voices at one time may be drawn this far apart. */
const BESIDE = 8;

function tap(drawn: Drawn, x: number, y: number): void {
  const [at, other] = [voice, 1 - voice].map((v) => cursorAt(drawn, x, y, strings, v));
  const far = (cursorThere: Cursor, v: number) => Math.abs(placeOf(drawn, cursorThere, strings, v)!.x - x);
  if (at) {
    emit('tap', at, other && far(other, 1 - voice) <= far(at, voice) + BESIDE ? other : undefined);
  }
}
</script>

<template>
  <Sheet
    :ctx="ctx"
    :song="song"
    profile="Tab"
    :cursor="(drawn: Drawn) => placeOf(drawn, cursor, strings, voice)"
    :sounding="(drawn: Drawn) => playing && placeOf(drawn, playing, strings, playing.voice)"
    @tap="tap"
    @failed="emit('failed')"
  />
</template>
