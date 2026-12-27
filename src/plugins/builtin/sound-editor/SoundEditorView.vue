<script setup lang="ts">
import { onScopeDispose, computed, useTemplateRef, shallowRef } from 'vue';
import { useDropZone, useEventListener, useFileDialog, useRafFn } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwPageHeader, TwProgress } from '@/shared/ui';
import type { Edit, Editor } from './editor';
import MarkedTimes from './MarkedTimes.vue';
import SaveSound from './SaveSound.vue';
import SoundWave from './SoundWave.vue';
import { formatTime } from './time';

/** One recording: opened or made here, cut, and saved as a file. */
const { ctx, editor } = defineProps<{ ctx: PluginContext; editor: Editor }>();
const { t } = useI18n();
const { sound, state, playback, can, length } = editor;
const pro = computed(() => ctx.services.get('settings').mode() === 'pro');
const busy = computed(() => state.value !== 'idle');

async function run(id: string, params?: object): Promise<void> {
  const result = await ctx.commands.execute(`sound-editor.${id}`, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
}
const edit = (what: Edit) => run('edit', { what });
const play = () => run(playback.playing.value ? 'stop' : 'play');

const picker = useFileDialog({ multiple: false, reset: true });
const open = (files: File[] | FileList | null) => files?.[0] && void run('open-file', { file: files[0] });
picker.onChange(open);
const choose = () => picker.open({ accept: ctx.services.get('audio').files.accept() });
const page = useTemplateRef('page');
const { isOverDropZone } = useDropZone(page, { onDrop: open });

const recorded = shallowRef({ seconds: 0, peak: 0 });
useRafFn(() => state.value === 'recording' && (recorded.value = editor.recorded()));

const TOOLS: { what: Edit; icon: string }[] = [
  { what: 'delete', icon: '✂️' },
  { what: 'keep', icon: '🎯' },
  { what: 'silence', icon: '🤫' },
  { what: 'copy', icon: '📄' },
  { what: 'paste', icon: '📋' },
];
const KEYS: Record<string, Edit> = { c: 'copy', v: 'paste', z: 'undo', y: 'redo' };
/** The usual keys. Before the app's own, whose undo is the song's. */
function key(event: KeyboardEvent): void {
  const target = event.target as HTMLElement;
  if (!sound.value || target.closest?.('dialog, textarea, select, input:not([type="range"], [type="checkbox"])')) {
    return;
  }
  const letter = event.key.toLowerCase();
  let action: (() => unknown) | undefined;
  if (event.ctrlKey || event.metaKey) {
    const what = letter === 'z' && event.shiftKey ? 'redo' : KEYS[letter];
    if (letter === 'a') {
      action = () => editor.mark(0, length.value);
    } else if (letter === 'x') {
      action = () => can.delete() && edit('copy').then(() => edit('delete'));
    } else if (what) {
      action = () => can[what]() && edit(what);
    }
  } else if (letter === 'delete' || letter === 'backspace') {
    action = () => can.delete() && edit('delete');
  } else if (letter === ' ' && !target.closest?.('button, a, input')) {
    action = play;
  }
  if (action && !event.altKey) {
    event.preventDefault();
    event.stopImmediatePropagation();
    void action();
  }
}
useEventListener(window, 'keydown', key, { capture: true });
onScopeDispose(() => {
  playback.stop();
  void editor.stopRecording();
});
</script>

<template>
  <section
    ref="page"
    class="max-w-4xl space-y-4 rounded-xl"
    :class="{ 'outline-2 outline-offset-8 outline-primary outline-dashed': isOverDropZone }"
    data-testid="sound-editor"
  >
    <TwPageHeader :title="t('sound-editor.name')" :subtitle="t('sound-editor.subtitle')" />
    <TwCard v-if="state === 'recording'">
      <div class="space-y-4 text-center" data-testid="sound-recording">
        <p class="font-display text-4xl tabular-nums">{{ formatTime(recorded.seconds) }}</p>
        <TwProgress :value="Math.round(recorded.peak * 100)" :max="100" :label="t('sound-editor.level')" />
        <TwButton variant="error" size="lg" data-testid="sound-record-stop" @click="run('record')">⏹ {{ t('sound-editor.stop') }}</TwButton>
      </div>
    </TwCard>
    <template v-else>
      <div class="flex flex-wrap items-center gap-3">
        <TwButton
          :variant="sound ? 'default' : 'primary'"
          :size="sound ? 'sm' : 'lg'"
          :disabled="busy"
          data-testid="sound-open"
          @click="choose"
        >
          📂 {{ t('sound-editor.openFile') }}
        </TwButton>
        <TwButton :size="sound ? 'sm' : 'lg'" :disabled="busy" data-testid="sound-record" @click="run('record')">
          🔴 {{ t('sound-editor.record') }}
        </TwButton>
        <p v-if="state === 'reading'" role="status" class="opacity-70">{{ t('sound-editor.reading') }}</p>
        <p v-else-if="!sound" class="text-sm opacity-70">{{ t('sound-editor.drop') }}</p>
      </div>
      <TwCard v-if="sound">
        <div class="space-y-4">
          <h2 class="truncate font-display text-xl" data-testid="sound-name">{{ sound.name }}</h2>
          <SoundWave :ctx="ctx" :editor="editor" />
          <div class="flex flex-wrap gap-2">
            <TwButton variant="primary" :disabled="busy || !length" data-testid="sound-play" @click="play">
              {{ playback.playing.value ? `⏹ ${t('sound-editor.stop')}` : `▶ ${t('sound-editor.play')}` }}
            </TwButton>
            <TwButton variant="ghost" :disabled="busy || !can.undo()" data-testid="sound-undo" @click="edit('undo')">
              ↩ {{ t('sound-editor.edits.undo') }}
            </TwButton>
            <TwButton variant="ghost" :disabled="busy || !can.redo()" data-testid="sound-redo" @click="edit('redo')">
              ↪ {{ t('sound-editor.edits.redo') }}
            </TwButton>
          </div>
          <div class="flex flex-wrap gap-2">
            <TwButton
              v-for="{ what, icon } in TOOLS"
              :key="what"
              :disabled="busy || !can[what]()"
              :data-testid="`sound-${what}`"
              @click="edit(what)"
            >
              <span aria-hidden="true">{{ icon }}</span> {{ t(`sound-editor.edits.${what}`) }}
            </TwButton>
          </div>
          <p class="text-sm opacity-70">{{ t('sound-editor.hint') }}</p>
          <MarkedTimes v-if="pro" :editor="editor" />
        </div>
      </TwCard>
      <TwCard v-if="sound">
        <div class="space-y-2">
          <SaveSound :ctx="ctx" :disabled="busy || !length" @save="run('save', $event)" />
          <p class="min-h-5 text-sm opacity-70" role="status">{{ state === 'saving' ? t('sound-editor.saving') : '' }}</p>
        </div>
      </TwCard>
    </template>
  </section>
</template>
