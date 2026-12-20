<script setup lang="ts">
import { computedAsync } from '@vueuse/core';
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { songParts, type Part, type PluginContext } from '@/plugin-api';
import { TwButton, TwSelect, TwToggle } from '@/shared/ui';
import { beatIn, beatsOf, hasFills, nameOf, type BeatClip } from './song';

/** The beat through the song: everywhere with one tap, and in pro mode a beat for each part. */
const { ctx, clipId, clips, pro } = defineProps<{ ctx: PluginContext; clipId: string; clips: readonly BeatClip[]; pro: boolean }>();
const emit = defineEmits<{ open: [clipId: string] }>();
const { t } = useI18n();

const parts = computedAsync(() => songParts(ctx.project.get(), (id) => ctx.services.get('audio').store.info(id)), [] as Part[]);
const beats = computed(() => beatsOf(clips));
const names = computed(() => beats.value.map(nameOf));
const open = computed(() => clips.find((c) => c.id === clipId));

async function run<R>(id: string, params: unknown): Promise<R | undefined> {
  const result = await ctx.commands.execute<R>(id, params);
  if (result.ok) {
    return result.value;
  }
  ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  return undefined;
}

/** Wanted before the beat goes through the song; after that the clips say it. */
const wanted = shallowRef(true);
const through = computed(() => clips.length > 1);
const fills = computed({
  get: () => (through.value ? hasFills(clips) : wanted.value),
  set: (on) => {
    wanted.value = on;
    if (through.value) {
      void run('beat-maker.through', { clipId, fills: on });
    }
  },
});

const NEW = '+';
const NONE = '-';
const free = computed(() => [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find((letter) => !names.value.includes(letter)));
const choices = computed(() => [
  ...names.value.map((name) => ({ value: name, label: t('beat-maker.song.beat', { name }) })),
  ...(free.value ? [{ value: NEW, label: t('beat-maker.song.variation', { name: free.value }) }] : []),
  { value: NONE, label: t('beat-maker.song.none') },
]);
const nameOfPart = (part: Part) => part.name ?? t('beat-maker.song.bars', { from: part.bars[0] + 1, to: part.bars[1] });
async function choose(part: Part, choice: string): Promise<void> {
  const beat = choice === NEW ? free.value : choice === NONE ? undefined : choice;
  const id = await run<string>('beat-maker.part', { clipId, startTick: part.startTick, beat });
  // a new variation is there to be changed
  if (id && choice === NEW) {
    emit('open', id);
  }
}
</script>

<template>
  <section v-if="open" class="space-y-3" data-testid="beat-song">
    <h2 class="text-lg font-semibold">{{ t('beat-maker.song.title') }}</h2>
    <div class="flex flex-wrap items-center gap-4">
      <TwButton variant="outline" data-testid="beat-through" @click="run('beat-maker.through', { clipId, fills })">{{
        t('beat-maker.song.through')
      }}</TwButton>
      <TwToggle v-model="fills" :label="t('beat-maker.song.fills')" data-testid="beat-fills" />
    </div>
    <ul v-if="pro" class="max-w-md space-y-1" data-testid="beat-parts">
      <li v-for="part in parts" :key="part.startTick" class="flex items-center justify-between gap-3">
        <span class="min-w-0 truncate">{{ nameOfPart(part) }}</span>
        <TwSelect
          :model-value="beatIn(clips, part) ?? NONE"
          size="sm"
          :options="choices"
          :label="t('beat-maker.song.beatOf', { part: nameOfPart(part) })"
          data-testid="beat-part"
          @update:model-value="choose(part, $event)"
        />
      </li>
    </ul>
    <p class="text-sm opacity-70">{{ t(pro ? 'beat-maker.song.hintPro' : 'beat-maker.song.hint') }}</p>
  </section>
</template>
