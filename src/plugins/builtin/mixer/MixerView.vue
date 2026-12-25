<script setup lang="ts">
import { useRafFn } from '@vueuse/core';
import { computed, onUnmounted, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { isFolder, MASTER, persisted, type AutomationTarget, type PluginContext } from '@/plugin-api';
import { TwButton, TwIconButton, TwPageHeader, TwToggle } from '@/shared/ui';
import { dbOf, holdPeak } from './levels';
import MixerListen from './MixerListen.vue';
import MixerStrip from './MixerStrip.vue';
import MixerControlEditor from './MixerControlEditor.vue';
import MixerVca from './MixerVca.vue';
import { placeOf, SMART_KNOBS } from './smart';

/** The mix of the open song: a strip for each track, the buses, the master. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();

const project = computed(() => ctx.project.get());
const tracks = computed(() => project.value.tracks.filter((tr) => tr.kind !== 'bus'));
const buses = computed(() => project.value.tracks.filter((tr) => tr.kind === 'bus' && !isFolder(tr)));
/** Folders first: the buses the tracks play through, then those they send to. */
const groups = computed(() => [...project.value.tracks.filter(isFolder), ...buses.value]);

/** Moves are written into lines while the song plays. */
const writing = persisted(ctx.storage, 'writeMoves', false);
const song = ctx.services.get('audio').song;
/** Where each move last wrote, by what it moves – a move is the turns of one target with no pause of more than a moment. */
const moves = new Map<string, { tick: number; at: number }>();
const PAUSE_MS = 400;

/**
 * A fader, a knob turned: while the song plays and moves are written, into the line of what it moves; else into its
 * value. `before`: its value until now, for a line that is new.
 */
function turn(trackId: string, target: AutomationTarget, value: number, before: number, set: () => Promise<void>): Promise<void> {
  if (!writing.value || !song.playing) {
    return set();
  }
  const key = `${trackId}:${target}`;
  const now = performance.now();
  const tick = song.positionTick;
  const move = moves.get(key);
  // what lies between the last turn and this one gives way; a new move begins where it is
  const from = move && now - move.at < PAUSE_MS ? move.tick : tick;
  moves.set(key, { tick, at: now });
  return run('automation.write', { trackId, target, from, tick, value, before });
}

async function run(id: string, params?: unknown): Promise<void> {
  const result = await ctx.commands.execute(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
}
const vcas = computed(() => project.value.vcas ?? []);
const addVca = () => run('vca.add', { name: t('mixer.vcaName', { n: vcas.value.length + 1 }) });
const addBus = () => run('track.add', { kind: 'bus', name: t('mixer.busName', { n: buses.value.length + 1 }) });

// levels, read once a frame; the highest held a moment
const levels = shallowRef(new Map<string, { db: number; held: number }>());
const holds = new Map<string, { db: number; at: number }>();
const meters = (() => {
  try {
    return ctx.services.get('player');
  } catch {
    return undefined;
  }
})();
/** How the mix is heard now: only while listening here, never saved. */
const listening = computed(() => meters?.listening() ?? { dim: false, mono: false, trackId: undefined });
// these are for the mix: away from it the song sounds as it is again, and nothing is there to stop it with
onUnmounted(() => {
  void run('listen.set', { dim: false, mono: false, trackId: '' });
  song.stop();
});
/** Whether the song plays, and where it is (seconds), read once a frame. */
const playing = shallowRef(song.playing);
const position = shallowRef(song.position);
const time = computed(() => `${Math.floor(position.value / 60)}:${(position.value % 60).toFixed(1).padStart(4, '0')}`);
const alone = (id: string) => run('listen.set', { trackId: listening.value.trackId === id ? '' : id });
useRafFn(() => {
  playing.value = song.playing;
  position.value = song.position;
  const now = performance.now();
  const next = new Map<string, { db: number; held: number }>();
  for (const [id, peak] of meters?.meters() ?? []) {
    const db = dbOf(peak);
    const held = holdPeak(holds.get(id), db, now);
    holds.set(id, held);
    next.set(id, { db, held: held.db });
  }
  levels.value = next;
});
const effects = (() => {
  try {
    return ctx.services.get('effects').list();
  } catch {
    return [];
  }
})();
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');
/** The routing page, when its plugin is on. */
const canRoute = ctx.commands.list().some((c) => c.id === 'routing.open');
/** Effects of others (Web Audio Modules), when that plugin is on. */
const canAddMore = ctx.commands.list().some((c) => c.id === 'wam-host.open');
const inserting = (trackId: string) => ({
  effects,
  pro: pro.value,
  // the tracks that may drive an effect of this one (sidechain); none for the master, which hears them all
  keys: trackId === MASTER ? [] : project.value.tracks.filter((tr) => tr.id !== trackId).map((tr) => ({ id: tr.id, name: tr.name })),
  onInsertKey: (id: string, key: string) => run('insert.set', { trackId, id, key }),
  onInsertAdd: (effect: string) => run('insert.add', { trackId, effect }),
  onInsertSet: (id: string, params: Record<string, number>) => {
    const [knob, value] = Object.entries(params)[0] ?? [];
    const slot = project.value.tracks.find((tr) => tr.id === trackId)?.inserts.find((s) => s.id === id);
    // one knob turned (pro mode): it may be written; a preset sets them all
    // the master has no lines of automation
    return Object.keys(params).length === 1 && knob !== undefined && trackId !== MASTER
      ? turn(trackId, `insert:${id}:${knob}`, value!, slot?.params[knob] ?? value!, () => run('insert.set', { trackId, id, params }))
      : run('insert.set', { trackId, id, params });
  },
  onInsertBypass: (id: string, bypass: boolean) => run('insert.set', { trackId, id, bypass }),
  onInsertSettings: (id: string, command: string) => run(command, { trackId, insertId: id }),
  onInsertRemove: (id: string) => run('insert.remove', { trackId, id }),
});
// knobs that turn several things at once: the four of simple mode where their effect is there, and each track's own
const knobsOf = (trackId: string) => {
  const track = project.value.tracks.find((tr) => tr.id === trackId)!;
  return SMART_KNOBS.filter((k) => effects.some((e) => e.id === k.effect)).map((knob) => ({ knob, value: placeOf(track, knob) }));
};
const smartOf = (track: (typeof tracks.value)[number]) => ({
  controls: track.controls ?? [],
  knobs: knobsOf(track.id),
  onSmart: (knob: string, value: number) => run('mixer.smart', { trackId: track.id, knob, value }),
  onControl: (id: string, value: number) =>
    turn(track.id, `control:${id}`, value, track.controls?.find((c) => c.id === id)?.value ?? value, () =>
      run('control.set', { trackId: track.id, id, value }),
    ),
  onEditControl: (id?: string) => (editing.value = { trackId: track.id, id }),
});
/** The smart control being mapped (pro mode); no id: a new one. */
const editing = shallowRef<{ trackId: string; id?: string }>();
const editingTrack = computed(() => project.value.tracks.find((tr) => tr.id === editing.value?.trackId));
const editingOpen = computed({ get: () => !!editingTrack.value, set: (on) => !on && (editing.value = undefined) });
async function saveControl(name: string, maps: unknown[]): Promise<void> {
  const { trackId, id } = editing.value!;
  if (id) {
    await run('control.set', { trackId, id, name, maps });
  } else {
    await run('control.add', { trackId, name, maps });
  }
}
const level = (id: string) => levels.value.get(id) ?? { db: -Infinity, held: -Infinity };
</script>

<template>
  <section class="space-y-4 pb-20" data-testid="mixer">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('mixer.back') }}</TwButton>
    <TwPageHeader :title="t('mixer.title', { title: project.title })" :subtitle="t('mixer.subtitle')" />
    <div v-if="tracks.length" class="flex items-center gap-3">
      <TwIconButton :label="t('mixer.toStart')" data-testid="mixer-start" @click="song.seek(0)">⏮</TwIconButton>
      <TwButton
        :variant="playing ? 'default' : 'primary'"
        data-testid="mixer-play"
        @click="run(song.playing ? 'song.stop' : 'song.play')"
        >{{ playing ? `■ ${t('mixer.stop')}` : `▶ ${t('mixer.play')}` }}</TwButton
      >
      <span class="tabular-nums" data-testid="mixer-time">{{ time }}</span>
    </div>
    <div v-if="tracks.length || pro" class="flex flex-wrap items-center gap-3">
      <TwToggle v-model="writing" :label="t('mixer.writeMoves')" data-testid="mixer-write" />
      <MixerListen v-if="meters" :mono="listening.mono" :dim="listening.dim" :pro="pro" @set="run('listen.set', $event)" />
      <TwButton v-if="canRoute" size="sm" variant="outline" data-testid="mixer-routing" @click="run('routing.open')">{{
        t('mixer.routing')
      }}</TwButton>
      <TwButton v-if="canAddMore" size="sm" variant="outline" data-testid="mixer-more-effects" @click="run('wam-host.open')">{{
        t('mixer.moreEffects')
      }}</TwButton>
    </div>
    <p v-if="writing" class="text-sm opacity-70">{{ t('mixer.writeHint') }}</p>
    <p v-if="!tracks.length" class="opacity-70">{{ t('mixer.empty') }}</p>
    <ul v-else class="flex gap-2 overflow-x-auto pb-2" data-testid="mixer-strips">
      <MixerStrip
        v-for="track in tracks"
        :key="track.id"
        kind="track"
        :name="track.name"
        :volume-db="track.volumeDb"
        :pan="track.pan"
        :mute="track.mute"
        :solo="track.solo"
        :sends="track.sends"
        :buses="buses"
        :inserts="track.inserts"
        :trim-db="track.trimDb"
        :phase="track.phase"
        :vca="track.vca"
        :vcas="vcas"
        v-bind="{ ...level(track.id), ...inserting(track.id), ...smartOf(track) }"
        @trim="run('track.set', { id: track.id, trimDb: $event })"
        @phase="run('track.set', { id: track.id, phase: $event })"
        @vca="run('track.set', { id: track.id, vca: $event })"
        :alone="listening.trackId === track.id"
        @alone="alone(track.id)"
        @volume="turn(track.id, 'volume', $event, track.volumeDb, () => run('track.set', { id: track.id, volumeDb: $event }))"
        @pan="turn(track.id, 'pan', $event, track.pan, () => run('track.set', { id: track.id, pan: $event }))"
        @mute="run('track.set', { id: track.id, mute: !track.mute })"
        @solo="run('track.set', { id: track.id, solo: !track.solo })"
        @send-add="run('send.add', { trackId: track.id, target: $event })"
        @send-level="(id, levelDb) => run('send.set', { trackId: track.id, id, levelDb })"
        @send-pre="(id, preFader) => run('send.set', { trackId: track.id, id, preFader })"
        @send-remove="run('send.remove', { trackId: track.id, id: $event })"
      />
      <MixerStrip
        v-for="bus in groups"
        :key="bus.id"
        :kind="isFolder(bus) ? 'folder' : 'bus'"
        :name="isFolder(bus) ? `📁 ${bus.name}` : bus.name"
        :volume-db="bus.volumeDb"
        :pan="bus.pan"
        :mute="bus.mute"
        :solo="bus.solo"
        :sends="bus.sends"
        :buses="buses"
        :inserts="bus.inserts"
        :trim-db="bus.trimDb"
        :phase="bus.phase"
        :vca="bus.vca"
        :vcas="vcas"
        v-bind="{ ...level(bus.id), ...inserting(bus.id) }"
        @trim="run('track.set', { id: bus.id, trimDb: $event })"
        @phase="run('track.set', { id: bus.id, phase: $event })"
        @vca="run('track.set', { id: bus.id, vca: $event })"
        :alone="listening.trackId === bus.id"
        @alone="alone(bus.id)"
        class="bg-base-200"
        @volume="turn(bus.id, 'volume', $event, bus.volumeDb, () => run('track.set', { id: bus.id, volumeDb: $event }))"
        @pan="turn(bus.id, 'pan', $event, bus.pan, () => run('track.set', { id: bus.id, pan: $event }))"
        @mute="run('track.set', { id: bus.id, mute: !bus.mute })"
        @solo="run('track.set', { id: bus.id, solo: !bus.solo })"
        @send-add="run('send.add', { trackId: bus.id, target: $event })"
        @send-level="(id, levelDb) => run('send.set', { trackId: bus.id, id, levelDb })"
        @send-pre="(id, preFader) => run('send.set', { trackId: bus.id, id, preFader })"
        @send-remove="run('send.remove', { trackId: bus.id, id: $event })"
      />
      <template v-if="pro">
        <MixerVca
          v-for="vca in vcas"
          :key="vca.id"
          :name="vca.name"
          :volume-db="vca.volumeDb"
          :mute="vca.mute"
          @volume="run('vca.set', { id: vca.id, volumeDb: $event })"
          @mute="run('vca.set', { id: vca.id, mute: !vca.mute })"
          @remove="run('vca.remove', { id: vca.id })"
        />
      </template>
      <li class="flex w-28 shrink-0 flex-col items-center justify-center gap-2">
        <TwButton size="sm" variant="outline" data-testid="mixer-add-bus" @click="addBus">＋ {{ t('mixer.addBus') }}</TwButton>
        <TwButton v-if="pro" size="sm" variant="outline" data-testid="mixer-add-vca" @click="addVca">＋ VCA</TwButton>
      </li>
      <MixerStrip
        kind="master"
        :name="t('mixer.master')"
        :volume-db="project.masterDb ?? 0"
        :inserts="project.masterInserts ?? []"
        v-bind="{ ...level(MASTER), ...inserting(MASTER) }"
        class="ms-auto border-primary"
        data-testid="mixer-master"
        @volume="run('project.setMaster', { volumeDb: $event })"
      />
    </ul>
    <p v-if="pro" class="text-sm opacity-70">{{ t('mixer.hint') }}</p>
    <MixerControlEditor
      v-if="editingTrack"
      v-model:open="editingOpen"
      :control="editingTrack.controls?.find((c) => c.id === editing?.id)"
      :track="editingTrack"
      :effects="effects"
      @save="saveControl"
      @remove="run('control.remove', { trackId: editingTrack.id, id: editing!.id })"
    />
  </section>
</template>
