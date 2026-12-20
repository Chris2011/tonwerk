<script setup lang="ts">
import { computedAsync, useIntervalFn } from '@vueuse/core';
import { computed, onUnmounted, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwPad, TwPageHeader, TwRange, TwSegmentedControl, TwSelect, TwToggle } from '@/shared/ui';
import { firstHow, PLAYER_IDS, PLAYERS, STYLES, type How, type PlayerId, type StyleId } from './band';
import { howOf, partsNow } from './clips';

/** The band: who plays, which style, and one pad for how – for the whole song or a part of it. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');
const { song } = ctx.services.get('audio');
const project = computed(() => ctx.project.get());

// where: all of the song or one of its parts
const WHOLE = 'whole';
const parts = computedAsync(() => partsNow(ctx), []);
const places = computed(() => [
  { value: WHOLE, label: t('session-players.whole') },
  ...parts.value.map((p) => ({
    value: String(p.startTick),
    label: t('session-players.part', { name: p.name ?? '', from: p.bars[0] + 1, to: p.bars[1] }).trim(),
  })),
]);
const place = shallowRef(WHOLE);
const range = computed(() => {
  const part = parts.value.find((p) => String(p.startTick) === place.value);
  return part && { startTick: part.startTick, endTick: part.endTick };
});

/** How each of them plays there now; nobody is there who rests. */
const playing = computed(() => {
  const [start, end] = [range.value?.startTick ?? 0, range.value?.endTick ?? Infinity];
  const hows = project.value.tracks
    .flatMap((track) => (track.kind === 'instrument' ? track.clips : []))
    .filter((c) => c.startTick < end && c.startTick + c.lengthTicks > start)
    .flatMap((c) => howOf(c) ?? []);
  return new Map(PLAYER_IDS.flatMap((id) => hows.find((h) => h.player === id) ?? []).map((how) => [how.player, how]));
});

// whom a change is for: all who play, or one of them in pro mode
const ALL = 'all';
const chosen = shallowRef<PlayerId | typeof ALL>(ALL);
const forWhom = computed({
  get: () => (pro.value && chosen.value !== ALL && playing.value.has(chosen.value) ? chosen.value : ALL),
  set: (id) => (chosen.value = id),
});
const whom = computed(() => [
  { value: ALL, label: t('session-players.all') } as const,
  ...[...playing.value.keys()].map((value) => ({ value, label: t(`session-players.players.${value}`) })),
]);
const how = computed<How>(
  () => (forWhom.value === ALL ? [...playing.value.values()][0] : playing.value.get(forWhom.value)) ?? firstHow('drums'),
);

const busy = shallowRef(false);
async function run<R>(id: string, params: unknown): Promise<R | undefined> {
  const result = await ctx.commands.execute<R>(id, params);
  if (result.ok) {
    return result.value;
  }
  ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  return undefined;
}
async function change(params: Partial<Omit<How, 'player'>> & { players?: PlayerId[] }): Promise<void> {
  busy.value = true;
  const players = params.players ?? (forWhom.value === ALL ? undefined : [forWhom.value]);
  const left = await run<PlayerId[]>('session-players.play', { ...range.value, ...params, players });
  if (left?.length) {
    ctx.ui.toast({
      kind: 'info',
      text: 'session-players.yours',
      params: { names: left.map((id) => t(`session-players.players.${id}`)).join(', ') },
    });
  }
  busy.value = false;
}
const toggle = (id: PlayerId, on: boolean) =>
  on ? change({ players: [id] }) : run('session-players.rest', { ...range.value, players: [id] });

const styles = computed(() => (Object.keys(STYLES) as StyleId[]).map((value) => ({ value, label: t(`session-players.styles.${value}`) })));
const style = computed({ get: () => how.value.style, set: (value) => void change({ style: value }) });

/** The pad and the sliders while they are dragged: kept at the end, one step to undo. */
const dragged = shallowRef<Partial<Pick<How, 'loud' | 'busy' | 'swing' | 'feel'>>>({});
const knob = (id: 'loud' | 'busy' | 'swing' | 'feel') =>
  computed({ get: () => dragged.value[id] ?? how.value[id], set: (value) => (dragged.value = { ...dragged.value, [id]: value }) });
const [loud, much, swing, feel] = [knob('loud'), knob('busy'), knob('swing'), knob('feel')];
async function keep(): Promise<void> {
  await change(dragged.value);
  dragged.value = {};
}

// the song to hear it in: the chosen part over and over, or all of it
const before = song.loop;
const sounds = shallowRef(song.playing);
useIntervalFn(() => (sounds.value = song.playing), 100);
function follow(): void {
  song.setLoop(range.value);
  song.seek(song.secondsAt(range.value?.startTick ?? 0));
}
async function toggleSong(): Promise<void> {
  if (song.playing) {
    await run('song.stop', {});
    return;
  }
  if (!playing.value.size) {
    await change({});
  }
  follow();
  await run('song.play', {});
}
watch(range, () => song.playing && follow());
onUnmounted(() => {
  song.stop();
  song.setLoop(before);
});
</script>

<template>
  <section class="space-y-5 pb-20" data-testid="band">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('session-players.back') }}</TwButton>
    <TwPageHeader :title="t('session-players.title', { title: project.title })" :subtitle="t('session-players.subtitle')" />
    <div class="flex flex-wrap items-center gap-3">
      <TwButton :variant="sounds ? 'default' : 'primary'" size="lg" :disabled="busy" data-testid="band-play" @click="toggleSong">{{
        sounds ? `■ ${t('session-players.stop')}` : `▶ ${t(playing.size ? 'session-players.listen' : 'session-players.begin')}`
      }}</TwButton>
      <TwSelect v-model="place" :options="places" :label="t('session-players.where')" data-testid="band-where" />
      <TwButton size="sm" variant="ghost" data-testid="band-undo" @click="run('edit.undo', undefined)"
        >↶ {{ t('session-players.undo') }}</TwButton
      >
    </div>

    <ul class="grid gap-3 sm:grid-cols-3">
      <TwCard v-for="id in PLAYER_IDS" :key="id" as="li">
        <div class="flex items-center gap-3">
          <span class="text-3xl" aria-hidden="true">{{ PLAYERS[id].icon }}</span>
          <TwToggle
            :model-value="playing.has(id)"
            :label="t(`session-players.players.${id}`)"
            :disabled="busy"
            :data-testid="`band-${id}`"
            @update:model-value="toggle(id, $event)"
          />
        </div>
      </TwCard>
    </ul>

    <template v-if="playing.size">
      <TwSegmentedControl v-if="pro" v-model="forWhom" :options="whom" :label="t('session-players.whom')" test-id-prefix="band-whom" />
      <TwSegmentedControl v-model="style" :options="styles" :label="t('session-players.style')" test-id-prefix="band-style" />
      <div class="grid items-start gap-6 sm:grid-cols-[16rem_1fr]">
        <TwPad
          v-model:x="much"
          v-model:y="loud"
          :x-label="t('session-players.pad.busy')"
          :y-label="t('session-players.pad.loud')"
          :left="t('session-players.pad.plain')"
          :right="t('session-players.pad.full')"
          :bottom="t('session-players.pad.soft')"
          :top="t('session-players.pad.strong')"
          data-testid="band-pad"
          @change="keep"
        />
        <div class="space-y-4">
          <template v-if="pro">
            <TwToggle
              :model-value="how.fills"
              :label="t('session-players.fills')"
              data-testid="band-fills"
              @update:model-value="change({ fills: $event })"
            />
            <label class="block max-w-sm space-y-1 text-sm">
              <span>{{ t('session-players.swing', { n: Math.round(swing * 100) }) }}</span>
              <TwRange
                v-model="swing"
                :min="0"
                :max="1"
                :step="0.05"
                :label="t('session-players.swing', { n: Math.round(swing * 100) })"
                data-testid="band-swing"
                @change="keep"
              />
            </label>
            <label class="block max-w-sm space-y-1 text-sm">
              <span>{{ t('session-players.feel', { n: Math.round(feel * 100) }) }}</span>
              <TwRange
                v-model="feel"
                :min="0"
                :max="1"
                :step="0.05"
                :label="t('session-players.feel', { n: Math.round(feel * 100) })"
                data-testid="band-feel"
                @change="keep"
              />
            </label>
          </template>
          <p class="text-sm opacity-70">{{ t(pro ? 'session-players.hintPro' : 'session-players.hint') }}</p>
        </div>
      </div>
    </template>
  </section>
</template>
