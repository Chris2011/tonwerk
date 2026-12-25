<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import type { EffectType } from '@/plugin-api';
import { useI18n } from 'vue-i18n';
import { TwButton, TwRange, TwSelect } from '@/shared/ui';
import { dbText, FADER, faderDb, faderPlace } from './levels';
import MixerInserts from './MixerInserts.vue';
import MixerMeter from './MixerMeter.vue';
import MixerControls from './MixerControls.vue';
import MixerTrim from './MixerTrim.vue';
import type { Knob, SmartKnob } from './smart';

/** One channel: meter, fader, pan, mute and solo, and – for a track or a folder – its sends to buses. */
const {
  name,
  volumeDb,
  pan,
  mute,
  solo,
  db,
  held,
  sends,
  buses,
  kind,
  inserts,
  effects,
  pro,
  keys,
  trimDb,
  phase,
  vca,
  vcas,
  alone,
  controls,
  knobs,
} = defineProps<{
  name: string;
  volumeDb: number;
  pan?: number;
  mute?: boolean;
  solo?: boolean;
  db: number;
  held: number;
  sends?: readonly { readonly id: string; readonly target: string; readonly levelDb: number; readonly preFader: boolean }[];
  buses?: readonly { readonly id: string; readonly name: string }[];
  kind: 'track' | 'folder' | 'bus' | 'master';
  inserts?: readonly {
    readonly id: string;
    readonly effect: string;
    readonly bypass: boolean;
    readonly params: Readonly<Record<string, number>>;
    readonly key?: string;
  }[];
  effects?: readonly EffectType[];
  pro?: boolean;
  /** Tracks that may drive an effect of this one (sidechain). */
  keys?: readonly { readonly id: string; readonly name: string }[];
  trimDb?: number;
  phase?: boolean;
  vca?: string;
  vcas?: readonly { id: string; name: string }[];
  /** Heard alone right now (pro mode's 🎧): only here, the song's solos stay. */
  alone?: boolean;
  /** Its smart controls (pro mode), and where the four of simple mode are; none: no knobs. */
  controls?: readonly Knob[];
  knobs?: readonly { knob: SmartKnob; value: number }[];
}>();
const emit = defineEmits<{
  volume: [db: number];
  pan: [pan: number];
  mute: [];
  solo: [];
  sendAdd: [busId: string];
  sendLevel: [id: string, db: number];
  sendPre: [id: string, pre: boolean];
  sendRemove: [id: string];
  insertAdd: [effect: string];
  trim: [db: number];
  phase: [on: boolean];
  vca: [id: string];
  alone: [];
  insertKey: [id: string, key: string];
  insertSet: [id: string, params: Record<string, number>];
  insertBypass: [id: string, bypass: boolean];
  insertRemove: [id: string];
  insertSettings: [id: string, command: string];
  smart: [knob: SmartKnob['id'], value: number];
  control: [id: string, value: number];
  editControl: [id?: string];
}>();
const { t } = useI18n();

const fader = computed({ get: () => faderPlace(volumeDb), set: (v: number) => emit('volume', faderDb(v)) });
const panning = computed({ get: () => pan ?? 0, set: (v: number) => emit('pan', v) });
const panText = computed(() => {
  const p = Math.round((pan ?? 0) * 100);
  return p === 0 ? t('mixer.centre') : p < 0 ? t('mixer.left', { n: -p }) : t('mixer.right', { n: p });
});
const nameOf = (id: string) => buses?.find((b) => b.id === id)?.name ?? '?';
const free = computed(() => (buses ?? []).filter((b) => !sends?.some((s) => s.target === b.id)));
const adding = shallowRef('');
const addOptions = computed(() => [{ value: '', label: t('mixer.sendTo') }, ...free.value.map((b) => ({ value: b.id, label: b.name }))]);
function add(id: string): void {
  if (id) {
    emit('sendAdd', id);
  }
  adding.value = '';
}
</script>

<template>
  <li class="flex w-28 shrink-0 flex-col items-center gap-2 rounded-xl border border-base-300 bg-base-100 p-2" data-testid="mixer-strip">
    <span class="w-full truncate text-center text-sm font-semibold" :title="name">{{ name }}</span>
    <MixerTrim
      v-if="pro && kind !== 'master'"
      :trim-db="trimDb"
      :phase="phase"
      :name="name"
      :vca="vca"
      :vcas="vcas"
      @trim="emit('trim', $event)"
      @phase="emit('phase', $event)"
      @vca="emit('vca', $event)"
    />
    <div class="flex items-end gap-2">
      <MixerMeter :db="db" :held="held" />
      <TwRange
        v-model="fader"
        vertical
        :min="FADER.min"
        :max="FADER.max"
        :step="0.5"
        :label="t('mixer.volume', { name })"
        data-testid="mixer-fader"
      />
    </div>
    <span class="text-xs tabular-nums" data-testid="mixer-db">{{ dbText(volumeDb) }} dB</span>
    <template v-if="kind !== 'master'">
      <TwRange v-model="panning" :min="-1" :max="1" :step="0.05" :label="t('mixer.pan', { name })" data-testid="mixer-pan" />
      <span class="text-xs">{{ panText }}</span>
      <div class="flex gap-1">
        <TwButton
          size="xs"
          :variant="mute ? 'primary' : 'outline'"
          :aria-pressed="mute"
          :aria-label="t('mixer.muteName', { name })"
          data-testid="mixer-mute"
          @click="emit('mute')"
          >M</TwButton
        >
        <TwButton
          v-if="kind === 'track' || kind === 'folder'"
          size="xs"
          :variant="solo ? 'primary' : 'outline'"
          :aria-pressed="solo"
          :aria-label="t('mixer.soloName', { name })"
          data-testid="mixer-solo"
          @click="emit('solo')"
          >S</TwButton
        >
        <TwButton
          v-if="pro || alone"
          size="xs"
          :variant="alone ? 'primary' : 'outline'"
          :aria-pressed="!!alone"
          :aria-label="t('mixer.alone', { name })"
          :title="t('mixer.aloneHint')"
          data-testid="mixer-alone"
          @click="emit('alone')"
          ><span aria-hidden="true">🎧</span></TwButton
        >
      </div>
    </template>
    <MixerControls
      v-if="knobs"
      :controls="controls ?? []"
      :knobs="knobs"
      :pro="!!pro"
      :name="name"
      @smart="(knob, value) => emit('smart', knob, value)"
      @turn="(id, value) => emit('control', id, value)"
      @edit="emit('editControl', $event)"
    />
    <MixerInserts
      v-if="effects?.length"
      :inserts="inserts ?? []"
      :effects="effects"
      :pro="!!pro"
      :name="name"
      :keys="keys ?? []"
      @add="emit('insertAdd', $event)"
      @key="(id, key) => emit('insertKey', id, key)"
      @set="(id, params) => emit('insertSet', id, params)"
      @bypass="(id, bypass) => emit('insertBypass', id, bypass)"
      @remove="emit('insertRemove', $event)"
      @settings="(id, command) => emit('insertSettings', id, command)"
    />
    <div
      v-if="(kind === 'track' || (kind === 'folder' && pro)) && buses?.length"
      class="w-full space-y-1 border-t border-base-300 pt-2"
      data-testid="mixer-sends"
    >
      <div v-for="send in sends" :key="send.id" class="space-y-1" data-testid="mixer-send">
        <div class="flex items-center gap-1 text-xs">
          <span class="min-w-0 flex-1 truncate">→ {{ nameOf(send.target) }}</span>
          <TwButton
            size="xs"
            variant="ghost"
            square
            :aria-label="t('mixer.sendRemove', { bus: nameOf(send.target) })"
            @click="emit('sendRemove', send.id)"
            >✕</TwButton
          >
        </div>
        <TwRange
          :model-value="faderPlace(send.levelDb)"
          :min="FADER.min"
          :max="FADER.max"
          :step="0.5"
          :label="t('mixer.sendLevel', { bus: nameOf(send.target) })"
          data-testid="mixer-send-level"
          @update:model-value="emit('sendLevel', send.id, faderDb($event))"
        />
        <TwButton
          size="xs"
          block
          :variant="send.preFader ? 'primary' : 'outline'"
          :aria-pressed="send.preFader"
          :title="t('mixer.preHint')"
          @click="emit('sendPre', send.id, !send.preFader)"
          >{{ t('mixer.pre') }}</TwButton
        >
      </div>
      <TwSelect
        v-if="free.length"
        v-model="adding"
        size="sm"
        class="w-full"
        :options="addOptions"
        :label="t('mixer.sendTo')"
        data-testid="mixer-send-add"
        @update:model-value="add"
      />
    </div>
  </li>
</template>
