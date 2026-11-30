<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useServices } from '@/app/services';
import { glossary } from '@/glossary/glossary';
import { tr } from '@/shared/i18n/i18n';
import { TwBadge, TwButton, TwInput } from '@/shared/ui';
import { findTour, tours as allTours } from '@/tours/tours';
import { faq } from './faq';
import { searchHelp, type HelpDoc } from './helpSearch';

/**
 * Ask the help a question in plain words: the best answers from the FAQ, the guides, the glossary, the tours and the
 * commands, each with its source and what to do next – open the answer, start the guide or tour, run the command.
 */
const emit = defineEmits<{ done: [] }>();
const { commands, tours, run } = useServices();
const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const question = shallowRef('');
/** Everything the help can answer with, in the current language – read at each question, as commands come and go. */
const docs = (): HelpDoc[] => [
  ...[...faq.values()].map((e) => ({ kind: 'faq' as const, id: e.id, title: tr(e.question), text: tr(e.answer) })),
  ...[...glossary.values()].map((e) => ({ kind: 'glossary' as const, id: e.id, title: tr(e.title), text: tr(e.text) })),
  ...allTours
    .filter((tour) => tour.steps.length)
    .map((tour) => ({
      kind: tour.title ? ('guide' as const) : ('tour' as const),
      id: tour.id,
      title: tr(tour.title ?? tour.steps[0]!.title),
      text: tour.steps.map((s) => tr(s.text)).join(' '),
    })),
  ...commands
    .list()
    .filter((c) => c.palette !== false && commands.isEnabled(c.id))
    .map((c) => ({ kind: 'command' as const, id: c.id, title: tr(c.title), text: c.description ?? '' })),
];
const answers = computed(() => searchHelp(question.value, docs()));
const asked = computed(() => question.value.trim().length > 0);

const TONES = { faq: 'primary', guide: 'success', glossary: 'neutral', tour: 'success', command: 'neutral' } as const;
/** A page of a plugin that may be switched off: only offered while it is there. */
const hasPage = (path: string) => router.resolve(path).name !== 'not-found';

async function act(doc: HelpDoc): Promise<void> {
  emit('done');
  if (doc.kind === 'command') {
    await run(doc.id);
  } else if (doc.kind === 'guide') {
    // a guide opens the pages of its steps itself
    tours.start(findTour(doc.id)!);
  } else if (doc.kind === 'tour') {
    const tour = findTour(doc.id)!;
    if (tour.route && tour.route !== route.path) {
      await router.push(tour.route);
    }
    tours.start(tour);
  } else {
    await router.push(doc.kind === 'faq' ? `/faq#${doc.id}` : '/glossary');
  }
}
const ACTION_PAGES = { faq: '/faq', glossary: '/glossary' } as const;
const canAct = (doc: HelpDoc) => (doc.kind === 'faq' || doc.kind === 'glossary' ? hasPage(ACTION_PAGES[doc.kind]) : true);
</script>

<template>
  <section class="space-y-3" data-testid="help-search">
    <TwInput
      v-model="question"
      type="search"
      :placeholder="t('help.askPlaceholder')"
      :aria-label="t('help.ask')"
      data-testid="help-question"
    />
    <ul v-if="asked" class="space-y-2" aria-live="polite" data-testid="help-answers">
      <li
        v-for="doc in answers"
        :key="`${doc.kind}:${doc.id}`"
        class="space-y-1 rounded-box border border-base-300 p-3"
        data-testid="help-answer"
      >
        <div class="flex flex-wrap items-center gap-2">
          <TwBadge :tone="TONES[doc.kind]">{{ t(`help.kinds.${doc.kind}`) }}</TwBadge>
          <span class="font-medium">{{ doc.title }}</span>
        </div>
        <p v-if="doc.text" class="line-clamp-3 text-sm opacity-80">{{ doc.text }}</p>
        <TwButton v-if="canAct(doc)" size="sm" variant="outline" data-testid="help-answer-action" @click="act(doc)">
          {{ t(`help.actions.${doc.kind}`) }}
        </TwButton>
      </li>
      <li v-if="!answers.length" class="text-sm opacity-70">{{ t('help.noAnswer') }}</li>
    </ul>
  </section>
</template>
