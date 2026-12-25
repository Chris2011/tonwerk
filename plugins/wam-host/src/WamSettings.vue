<script setup lang="ts">
import { useDebounceFn, useEventListener, useRafFn } from '@vueuse/core';
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { MASTER, type PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwPageHeader, TwPianoKeyboard } from '@/shared/ui';
import { hostedOf } from './hostedWam';
import { useTell } from './useTell';

/** The window a module brings, with the song or keys to hear it; what is set there is kept in the song. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const route = useRoute();
const tell = useTell(ctx);
const player = ctx.services.get('player');
const { song, engine } = ctx.services.get('audio');

const trackId = String(route.query.track ?? '');
const insertId = route.query.insert ? String(route.query.insert) : undefined;
const track = computed(() => ctx.project.get().tracks.find((tr) => tr.id === trackId));
const trackName = computed(() => (trackId === MASTER ? t('wam-host.wholeMix') : (track.value?.name ?? '')));
const name = computed(() => {
  const slots = trackId === MASTER ? ctx.project.get().masterInserts : track.value?.inserts;
  const effect = slots?.find((slot) => slot.id === insertId)?.effect;
  const ref = track.value?.kind === 'instrument' ? track.value.instrument : undefined;
  return insertId
    ? ctx.services
        .get('effects')
        .list()
        .find((e) => e.id === effect)?.name
    : ref && ctx.services.get('instruments').forTrack(ref)?.name;
});

const wam = hostedOf(player.made(trackId, insertId));
const place = useTemplateRef<HTMLElement>('place');
const state = shallowRef<'loading' | 'open' | 'gone'>(wam ? 'loading' : 'gone');
let close: (() => void) | undefined;
let left = false;

let last: string | undefined;
async function keep(): Promise<void> {
  // an undo may have taken it away, or made another
  if (state.value !== 'open' || !wam || hostedOf(player.made(trackId, insertId)) !== wam) {
    return;
  }
  const now = await wam.snapshot();
  const text = JSON.stringify(now);
  if (!now || text === last) {
    return;
  }
  last = text;
  const result = await (insertId
    ? ctx.commands.execute('insert.set', { trackId, id: insertId, ...now })
    : ctx.commands.execute('track.set', { id: trackId, instrumentState: now.state }));
  if (!result.ok) {
    tell(result.error);
  }
}

onMounted(async () => {
  try {
    const opened = await wam?.window();
    if (left || !opened) {
      opened?.close();
      return;
    }
    close = opened.close;
    place.value!.append(opened.element);
    last = JSON.stringify(await wam!.snapshot());
    state.value = 'open';
  } catch (error) {
    state.value = 'gone';
    tell(error);
  }
});
// a knob is let go of anywhere on the page
const soon = useDebounceFn(() => keep().catch(tell), 400);
for (const event of ['pointerup', 'keyup', 'change', 'wheel'] as const) {
  useEventListener(window, event, () => void soon(), { passive: true });
}
onBeforeUnmount(() => {
  left = true;
  void keep().catch(tell);
  close?.();
  held.forEach((release) => release());
  song.stop();
});

const playing = shallowRef(song.playing);
useRafFn(() => (playing.value = song.playing));
const held = new Map<number, () => void>();
const pressed = shallowRef<number[]>([]);
async function down(pitch: number): Promise<void> {
  // the browser lets sound begin only with a touch or a click
  await engine.resume();
  held.get(pitch)?.();
  held.set(pitch, player.hold(trackId, pitch, 100));
  pressed.value = [...held.keys()];
}
function up(pitch: number): void {
  held.get(pitch)?.();
  held.delete(pitch);
  pressed.value = [...held.keys()];
}
const play = async () => {
  const result = await ctx.commands.execute(song.playing ? 'song.stop' : 'song.play');
  if (!result.ok) {
    tell(result.error);
  }
};
</script>

<template>
  <section class="space-y-4 pb-20" data-testid="wam-settings">
    <TwButton variant="ghost" size="sm" :to="insertId ? '/mixer' : '/studio/song'">← {{ t('wam-host.back') }}</TwButton>
    <TwPageHeader :title="name ?? t('wam-host.settings.title')" :subtitle="t('wam-host.settings.subtitle', { track: trackName })" />
    <TwButton :variant="playing ? 'default' : 'primary'" data-testid="wam-settings-play" @click="play">{{
      playing ? `■ ${t('wam-host.settings.stop')}` : `▶ ${t('wam-host.settings.play')}`
    }}</TwButton>
    <p v-if="state === 'loading'" role="status" class="opacity-70">{{ t('wam-host.loading') }}</p>
    <TwAlert v-else-if="state === 'gone'" tone="error">{{ t('wam-host.settings.gone') }}</TwAlert>
    <div ref="place" class="overflow-auto" data-testid="wam-settings-window" />
    <TwPianoKeyboard
      v-if="!insertId && state === 'open'"
      class="h-28"
      :from="48"
      :to="72"
      :pressed="pressed"
      :label="t('wam-host.settings.keys')"
      data-testid="wam-settings-keys"
      @note-on="down"
      @note-off="up"
    />
  </section>
</template>
