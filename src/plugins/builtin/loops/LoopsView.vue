<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core';
import { computed, onUnmounted, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { timelineOf, useSongKey, type PluginContext } from '@/plugin-api';
import { TwButton, TwPageHeader, TwSegmentedControl, TwSelect } from '@/shared/ui';
import LoopRow from './LoopRow.vue';
import { LOOPS, MOODS, PLAYERS, type Mood, type Player } from './loops';
import type { createPreview } from './preview';

/** The loops by mood and instrument: heard with the song, then laid into all of it or one part. */
const { ctx, listen } = defineProps<{ ctx: PluginContext; listen: ReturnType<typeof createPreview> }>();
const { t } = useI18n();
const settings = ctx.services.get('settings');
const { song } = ctx.services.get('audio');
const project = computed(() => ctx.project.get());

async function run(id: string, params?: unknown): Promise<boolean> {
  const result = await ctx.commands.execute(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
  return result.ok;
}

// the loops of one's own: made in pro mode, there for all
const own = shallowRef<{ id: string; name: string; own?: boolean; inKey?: boolean }[]>([]);
async function load(): Promise<void> {
  const result = await ctx.commands.execute<typeof own.value>('loops.list');
  own.value = result.ok ? result.value.filter((l) => l.own) : [];
}
void load();
async function change(id: string, params: unknown): Promise<void> {
  await run(id, params);
  await load();
}

const OWN = 'own';
const mood = shallowRef<Mood | typeof OWN>('happy');
const moods = computed(() => [
  ...(Object.keys(MOODS) as Mood[]).map((value) => ({ value, label: t(`loops.moods.${value}`) })),
  ...(own.value.length ? [{ value: OWN, label: t('loops.moods.own') } as const] : []),
]);
/** The last one was deleted: its list goes. */
watch(
  () => own.value.length,
  (n) => !n && mood.value === OWN && (mood.value = 'happy'),
);
const groups = computed(() =>
  mood.value === OWN
    ? [{ id: OWN, title: '', loops: own.value }]
    : (Object.keys(PLAYERS) as Player[])
        .map((id) => ({
          id,
          title: `${PLAYERS[id].icon} ${t(`loops.players.${id}`)}`,
          loops: LOOPS.filter((l) => l.mood === mood.value && l.player === id).map((l) => ({
            id: l.id,
            name: t(`loops.names.${l.id}`),
            inKey: undefined,
          })),
        }))
        .filter((group) => group.loops.length),
);

// where a loop goes: all of the song, one part, or – in pro mode – the loop set in the studio
const WHOLE = 'whole';
const CYCLE = 'cycle';
const before = song.loop;
const places = computed(() => {
  const timeline = timelineOf(project.value);
  const bars = (a: number, b: number) => ({ from: timeline.bar(a) + 1, to: timeline.bar(b - 1) + 1 });
  return [
    { value: WHOLE, label: t('loops.where.whole') },
    ...project.value.sections.map((s) => ({
      value: s.id,
      label: t('loops.where.part', { name: s.name, ...bars(s.startTick, s.endTick) }),
      range: { startTick: s.startTick, endTick: s.endTick },
    })),
    ...(before && settings.mode() === 'pro'
      ? [{ value: CYCLE, label: t('loops.where.cycle', bars(before.startTick, before.endTick)), range: { ...before } }]
      : []),
  ];
});
const place = shallowRef(WHOLE);
const range = computed(() => {
  const found = places.value.find((p) => p.value === place.value);
  return found && 'range' in found ? found.range : undefined;
});

const {
  key,
  options: keys,
  label: keyLabel,
} = useSongKey(
  () => project.value,
  async (id, params) => {
    if (await run(id, params)) {
      await run('loops.follow');
    }
  },
);

const hear = (id: string) => run('loops.listen', listen.playing.value === id ? {} : { id, startTick: range.value?.startTick ?? 0 });
// another key or place: the loop that is heard goes there too
watch(
  [key, range],
  () => listen.playing.value && run('loops.listen', { id: listen.playing.value, startTick: range.value?.startTick ?? 0 }),
);

const busy = shallowRef(false);
/** Where the loop plays in the song, and where it is heard, it goes along. */
async function setInKey(id: string, inKey: boolean): Promise<void> {
  busy.value = true;
  await change('loops.setInKey', { id, inKey });
  await run('loops.follow');
  if (listen.playing.value === id) {
    await run('loops.listen', { id, startTick: range.value?.startTick ?? 0 });
  }
  busy.value = false;
}
async function add(id: string): Promise<void> {
  busy.value = true;
  if (await run('loops.add', { id, ...range.value })) {
    // it is in the song now: heard there
    if (listen.playing.value === id) {
      listen.stop();
    }
    ctx.ui.toast({ kind: 'success', text: 'loops.added' });
  }
  busy.value = false;
}

// the song to hear them with: the chosen part over and over, or all of it
const playing = shallowRef(song.playing);
useIntervalFn(() => (playing.value = song.playing), 100);
function follow(): void {
  song.setLoop(range.value);
  song.seek(song.secondsAt(range.value?.startTick ?? 0));
}
async function toggleSong(): Promise<void> {
  if (song.playing) {
    await run('song.stop');
    return;
  }
  follow();
  await run('song.play');
}
watch(range, () => song.playing && follow());
onUnmounted(() => {
  listen.stop();
  song.stop();
  song.setLoop(before);
});
</script>

<template>
  <section class="space-y-5 pb-20" data-testid="loops">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('loops.back') }}</TwButton>
    <TwPageHeader :title="t('loops.title', { title: project.title })" :subtitle="t('loops.subtitle')" />
    <div class="flex flex-wrap items-center gap-3">
      <TwButton v-if="project.tracks.length" :variant="playing ? 'default' : 'primary'" data-testid="loops-play" @click="toggleSong">{{
        playing ? `■ ${t('loops.stopSong')}` : `▶ ${t('loops.playSong')}`
      }}</TwButton>
      <TwSelect v-if="places.length > 1" v-model="place" :options="places" :label="t('loops.where.label')" data-testid="loops-where" />
      <TwSelect v-model="key" :options="keys" :label="keyLabel" data-testid="loops-key" />
      <TwButton size="sm" variant="ghost" data-testid="loops-undo" @click="run('edit.undo')">↶ {{ t('loops.undo') }}</TwButton>
    </div>
    <TwSegmentedControl v-model="mood" :options="moods" :label="t('loops.mood')" test-id-prefix="loops-mood" />
    <div class="grid items-start gap-6 md:grid-cols-2">
      <section v-for="group in groups" :key="group.id" class="space-y-2" :data-testid="`loops-${group.id}`">
        <h2 v-if="group.title" class="font-semibold">{{ group.title }}</h2>
        <ul class="space-y-2">
          <LoopRow
            v-for="{ id, name, inKey } in group.loops"
            :key="id"
            :name="name"
            :heard="listen.playing.value === id"
            :own="group.id === OWN"
            :busy="busy"
            :in-key="settings.mode() === 'pro' ? inKey : undefined"
            @in-key="setInKey(id, $event)"
            @hear="hear(id)"
            @add="add(id)"
            @rename="change('loops.rename', { id, name: $event })"
            @remove="change('loops.remove', { id })"
          />
        </ul>
      </section>
    </div>
    <p class="text-sm opacity-70">{{ t(mood === OWN && own.some((l) => l.inKey !== undefined) ? 'loops.hintOwn' : 'loops.hint') }}</p>
  </section>
</template>
