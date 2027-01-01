<script setup lang="ts">
import { useTimeoutFn } from '@vueuse/core';
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwDialog } from '@/shared/ui';
import type { Answer, Approvals } from './approvals';
import { useProgramName } from './programName';

/** Asks whether a program may use Tonwerk, wherever in the app the person is. Closing it is a no. */
const { approvals } = defineProps<{ approvals: Approvals }>();
const { t } = useI18n();
const nameOf = useProgramName();

const question = computed(() => approvals.questions[0]);
const title = computed(() => t('remote-api.ask.title', { name: nameOf(question.value?.program ?? '') }));
/** A click meant for what was there a moment ago must not answer either. */
const ready = shallowRef(false);
const { start } = useTimeoutFn(() => (ready.value = true), 600);
watch(question, () => {
  ready.value = false;
  start();
});
function answer(to: Answer): void {
  ready.value = false;
  if (question.value) {
    void approvals.answer(question.value, to);
  }
}
</script>

<template>
  <TwDialog
    v-if="question"
    :key="question.program"
    :open="true"
    :label="title"
    :close-label="t('remote-api.ask.never')"
    @update:open="answer('never')"
  >
    <div class="space-y-4 p-6 text-base" data-testid="remote-ask">
      <!-- takes the focus: a key pressed while typing elsewhere must not answer -->
      <h2 class="font-display text-xl font-semibold break-words outline-none" tabindex="-1" autofocus>{{ title }}</h2>
      <p>{{ t('remote-api.ask.text') }}</p>
      <p class="text-sm opacity-70">
        {{ t('remote-api.ask.wants', { command: t(question.wants) }) }} {{ t('remote-api.ask.name', { name: question.program }) }}
      </p>
      <div class="flex flex-wrap justify-end gap-2">
        <TwButton :disabled="!ready" data-testid="remote-never" @click="answer('never')">{{ t('remote-api.ask.never') }}</TwButton>
        <TwButton :disabled="!ready" data-testid="remote-once" @click="answer('once')">{{ t('remote-api.ask.once') }}</TwButton>
        <TwButton variant="primary" :disabled="!ready" data-testid="remote-always" @click="answer('always')">{{
          t('remote-api.ask.always')
        }}</TwButton>
      </div>
    </div>
  </TwDialog>
</template>
