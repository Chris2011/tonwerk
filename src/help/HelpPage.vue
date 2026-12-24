<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useServices } from '@/app/services';
import { tr } from '@/shared/i18n/i18n';
import { TwButton } from '@/shared/ui';
import { guidesOn, toursFor, type Tour } from '@/tours/tours';
import { faq } from './faq';

/** What the help knows about the open page: what it is for, its tour and guides, and the questions of its plugin. */
const emit = defineEmits<{ start: [tour: Tour] }>();
const { plugins } = useServices();
const { t } = useI18n();
const route = useRoute();

const plugin = computed(() => plugins.get(String(route.meta.pluginId))?.manifest);
const tours = computed(() => toursFor(route.path));
const guides = computed(() => guidesOn(route.path));
const questions = computed(() => [...faq.values()].filter((entry) => entry.pluginId === route.meta.pluginId));
</script>

<template>
  <section v-if="plugin || tours.length || guides.length" class="space-y-3" data-testid="help-page">
    <div v-if="plugin">
      <h3 class="font-medium">{{ tr(plugin.name) }}</h3>
      <p v-if="plugin.description" class="text-sm opacity-70">{{ tr(plugin.description) }}</p>
    </div>
    <div v-if="tours.length || guides.length" class="flex flex-wrap gap-2">
      <TwButton v-for="tour in tours" :key="tour.id" variant="primary" size="sm" data-testid="help-tour" @click="emit('start', tour)">
        {{ t('help.startTour') }}
      </TwButton>
      <TwButton v-for="guide in guides" :key="guide.id" size="sm" :data-testid="`help-guide-${guide.id}`" @click="emit('start', guide)">
        {{ tr(guide.title!) }}
      </TwButton>
    </div>
    <div v-if="questions.length" class="space-y-1 text-sm">
      <details v-for="entry in questions" :key="entry.id" data-testid="help-page-question">
        <summary class="cursor-pointer py-1 font-medium pointer-coarse:py-3">{{ tr(entry.question) }}</summary>
        <p class="pb-2 whitespace-pre-line opacity-80">{{ tr(entry.answer) }}</p>
      </details>
    </div>
  </section>
</template>
