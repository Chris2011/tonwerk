<script setup lang="ts">
import { onClickOutside, onKeyStroke, useIntervalFn, useTimeoutFn } from '@vueuse/core';
import { computed, onBeforeUnmount, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwInput } from '@/shared/ui';
import type { Pose } from './figure';
import type { Guide } from './guide';
import type { PageHelp } from './pageHelp';
import TaktiloStage from './TaktiloStage.vue';

/**
 * Taktilo in the corner: a click opens his speech bubble with help for the open page – what just went wrong, the page's
 * tour (first, after several errors there), questions from its FAQ – and the help, his page and the off switch. After an
 * error he only looks thoughtful; he never opens the bubble himself. He stands still while Tonwerk plays or listens.
 */
const { ctx, guide } = defineProps<{ ctx: PluginContext; guide: Guide }>();
const { t } = useI18n();
const root = useTemplateRef<HTMLElement>('root');
const open = shallowRef(false);
const help = shallowRef<PageHelp>(guide.help());
const greeting = shallowRef(false);
/** The AI assistant is set up and free: then he takes questions himself and hands them to it. */
const canAsk = shallowRef(false);
const question = shallowRef('');
const { start: greet } = useTimeoutFn(() => (greeting.value = false), 1800, { immediate: false });
const busy = shallowRef(guide.busy());
const puzzled = shallowRef(guide.puzzled());
useIntervalFn(() => {
  busy.value = guide.busy();
  puzzled.value = guide.puzzled();
}, 500);
const pose = computed<Pose>(() => {
  if (!open.value) {
    return puzzled.value ? 'thinking' : 'idle';
  }
  return greeting.value || guide.voice.speaking.value ? 'talking' : 'listening';
});
const hello = computed(() => {
  if (help.value.struggling) {
    return 'avatar-guide.corner.struggling';
  }
  return help.value.error ? 'avatar-guide.corner.error' : 'avatar-guide.corner.hello';
});

function toggle(): void {
  open.value = !open.value;
  greeting.value = open.value;
  if (open.value) {
    help.value = guide.help();
    canAsk.value = !!ctx.commands.list().find((c) => c.id === 'ai-assistant.ask')?.enabled;
    guide.heard();
    puzzled.value = false;
    greet();
    say();
  } else {
    guide.voice.stop();
  }
}
/** Words his voice began, for the lip sync. */
const words = shallowRef(0);
/** Reads the bubble aloud, if he may speak – never while Tonwerk plays or listens. */
function say(): void {
  if (guide.speaks.value && !guide.busy()) {
    guide.voice.speak([t(hello.value), help.value.error].filter(Boolean).join(' '), () => words.value++);
  }
}
function close(): void {
  open.value = false;
  guide.voice.stop();
}
onBeforeUnmount(() => guide.voice.stop());
onClickOutside(root, close);
onKeyStroke('Escape', () => open.value && close());

async function act(command: string): Promise<void> {
  close();
  await ctx.commands.execute(command);
}
async function ask(): Promise<void> {
  const text = question.value.trim();
  if (text) {
    close();
    question.value = '';
    await ctx.commands.execute('ai-assistant.ask', { question: text });
  }
}
function showTour(id: string): void {
  close();
  ctx.services.get('tours').start(id);
}
function readFaq(id: string): void {
  close();
  void ctx.ui.navigate(`/faq#${id}`);
}
function switchOff(): void {
  close();
  guide.shown.value = false;
  ctx.ui.toast({ kind: 'info', text: 'avatar-guide.corner.offToast' });
}
</script>

<template>
  <div ref="root" class="flex flex-col items-end gap-2" data-testid="taktilo-corner">
    <TwCard
      v-if="open"
      class="w-72 max-w-[calc(100vw-1.5rem)] shadow-lg"
      role="dialog"
      :aria-label="t('avatar-guide.name')"
      data-testid="taktilo-bubble"
    >
      <div aria-live="polite" class="space-y-2">
        <p>{{ t(hello) }}</p>
        <p v-if="help.error" class="rounded-box bg-base-200 p-2 text-sm" data-testid="taktilo-error">{{ help.error }}</p>
      </div>
      <form v-if="canAsk" class="mt-3 flex gap-2" data-testid="taktilo-ask-ai" @submit.prevent="ask">
        <TwInput
          v-model="question"
          class="min-w-0 flex-1"
          :aria-label="t('avatar-guide.corner.question')"
          :placeholder="t('avatar-guide.corner.question')"
          data-testid="taktilo-question"
        />
        <TwButton type="submit" size="sm" variant="primary" :disabled="!question.trim()">{{ t('avatar-guide.corner.send') }}</TwButton>
      </form>
      <div class="mt-3 flex flex-col gap-2">
        <TwButton
          v-if="help.tour"
          size="sm"
          :variant="help.struggling ? 'primary' : 'default'"
          data-testid="taktilo-tour"
          @click="showTour(help.tour)"
        >
          {{ t('avatar-guide.corner.tour') }}
        </TwButton>
        <TwButton size="sm" :variant="help.struggling ? 'default' : 'primary'" data-testid="taktilo-ask" @click="act('app.help')">
          {{ t('avatar-guide.corner.ask') }}
        </TwButton>
        <template v-if="help.faq.length">
          <p class="mt-1 text-xs font-semibold opacity-70">{{ t('avatar-guide.corner.faq') }}</p>
          <TwButton
            v-for="entry in help.faq"
            :key="entry.id"
            size="xs"
            variant="ghost"
            class="h-auto justify-start py-1 text-left font-normal"
            data-testid="taktilo-faq"
            @click="readFaq(entry.id)"
          >
            {{ t(entry.question) }}
          </TwButton>
        </template>
        <div class="mt-1 flex justify-between gap-2">
          <TwButton size="xs" variant="ghost" data-testid="taktilo-meet" @click="act('avatar-guide.open')">{{
            t('avatar-guide.open')
          }}</TwButton>
          <TwButton size="xs" variant="ghost" data-testid="taktilo-off" @click="switchOff">{{ t('avatar-guide.corner.off') }}</TwButton>
        </div>
      </div>
    </TwCard>
    <TwButton
      variant="bare"
      class="block h-24 w-20 cursor-pointer rounded-box sm:h-28 sm:w-24"
      :aria-label="t(open ? 'avatar-guide.corner.close' : puzzled ? 'avatar-guide.corner.openError' : 'avatar-guide.corner.open')"
      :aria-expanded="open"
      data-testid="taktilo-button"
      @click="toggle"
    >
      <TaktiloStage :pose="pose" :paused="busy" :words="words" :label="t('avatar-guide.name')">
        <span class="text-2xl" aria-hidden="true">♪</span>
      </TaktiloStage>
    </TwButton>
  </div>
</template>
