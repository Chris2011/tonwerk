<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwCard, TwPianoKeyboard, TwSelect, TwToggle } from '@/shared/ui';
import NoteEffects from './NoteEffects.vue';
import type { Studio } from './studio';

/** The armed instrument track: its instrument, the keys to play it with, a MIDI keyboard. */
const { studio } = defineProps<{ studio: Studio }>();
const emit = defineEmits<{ instrument: [instrumentId: string] }>();
const { t } = useI18n();

const track = computed(() => studio.project.value.tracks.find((tr) => tr.id === studio.armed.value && tr.kind === 'instrument'));
/** What plays it now – of an imported part perhaps a sound that is not in the list. */
const playing = computed(() => (track.value?.kind === 'instrument' ? studio.instrumentOf(track.value.instrument) : undefined));
const choices = computed(() => {
  const all = studio.instruments();
  return [...(playing.value && !all.some((i) => i.id === playing.value!.id) ? [playing.value] : []), ...all].map((i) => ({
    value: i.id,
    label: t(i.name),
  }));
});
const chosen = computed({
  get: () => playing.value?.id ?? '',
  set: (id: string) => emit('instrument', id),
});
/** Drums are no pitches: nothing to put in key. */
const pitched = computed(() => (track.value?.kind === 'instrument' && !playing.value?.drums ? track.value : undefined));
const pressed = computed(() => [...studio.down.keys()]);
const moreSounds = studio.has('soundfonts.open');
const othersSounds = studio.has('wam-host.open');
const openOthers = (trackId: string) => studio.execute('wam-host.open', { trackId }).catch(studio.tell);
const openSounds = (trackId: string) => studio.execute('soundfonts.open', { trackId }).catch(studio.tell);
const connect = () => studio.connectMidi().catch(studio.tell);
</script>

<template>
  <TwCard v-if="track" data-testid="studio-instrument">
    <div class="flex flex-wrap items-center gap-3">
      <span class="font-semibold">🎹 {{ track.name }}</span>
      <TwSelect
        v-if="choices.length"
        v-model="chosen"
        size="sm"
        :options="choices"
        :label="t('studio.keys.instrument')"
        data-testid="studio-instrument-choice"
      />
      <TwButton v-if="moreSounds" size="sm" variant="outline" data-testid="studio-more-sounds" @click="openSounds(track.id)">{{
        t('studio.keys.moreSounds')
      }}</TwButton>
      <TwButton v-if="othersSounds" size="sm" variant="outline" data-testid="studio-others-sounds" @click="openOthers(track.id)">{{
        t('studio.keys.othersSounds')
      }}</TwButton>
      <TwButton
        v-if="playing?.settings"
        size="sm"
        variant="outline"
        data-testid="studio-instrument-settings"
        @click="studio.execute(playing!.settings!, { trackId: track.id }).catch(studio.tell)"
        >{{ t('studio.keys.settings') }}</TwButton
      >
      <TwToggle v-model="studio.snapNotes.value" :label="t('studio.keys.snap')" data-testid="studio-snap-notes" />
      <template v-if="studio.midiSupported()">
        <span v-if="studio.midiDevices.value?.length" class="text-sm opacity-70" data-testid="studio-midi-devices">{{
          t('studio.keys.connected', { names: studio.midiDevices.value.join(', ') })
        }}</span>
        <span v-else-if="studio.midiDevices.value" class="text-sm opacity-70">{{ t('studio.keys.none') }}</span>
        <TwButton v-else size="sm" variant="outline" data-testid="studio-midi-connect" @click="connect">{{
          t('studio.keys.connect')
        }}</TwButton>
      </template>
      <TwButton size="sm" variant="ghost" class="ms-auto" data-testid="studio-keys-close" @click="studio.armed.value = undefined">{{
        t('studio.keys.close')
      }}</TwButton>
    </div>
    <p v-if="!choices.length" class="text-sm opacity-70">{{ t('studio.keys.noInstruments') }}</p>
    <NoteEffects v-if="pitched" :key="pitched.id" :studio="studio" :track-id="pitched.id" :slots="pitched.noteEffects" />
    <TwPianoKeyboard
      class="h-28"
      :from="48"
      :to="72"
      :pressed="pressed"
      :label="t('studio.keys.label')"
      data-testid="studio-keys"
      @note-on="studio.noteOn($event)"
      @note-off="studio.noteOff($event)"
    />
  </TwCard>
</template>
