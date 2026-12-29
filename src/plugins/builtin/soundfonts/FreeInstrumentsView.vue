<script setup lang="ts">
import { computedAsync } from '@vueuse/core';
import { computed, onBeforeUnmount, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwInput, TwPageHeader, TwProgress } from '@/shared/ui';
import type { Fonts } from './fonts';
import { freeList, KINDS, type FreeInstrument, type FreeInstruments } from './freeInstruments';

/** Recorded instruments that are free to use, one tap away. Pro: other ways to play them, who recorded them. */
const { ctx, fonts, free } = defineProps<{ ctx: PluginContext; fonts: Fonts; free: FreeInstruments }>();
const { t, locale } = useI18n();
const route = useRoute();
const pro = computed(() => ctx.services.get('settings').mode() === 'pro');
const { loading } = free;

const list = computedAsync(freeList);
const nameOf = ({ id }: Pick<FreeInstrument, 'id'>) => t(`soundfonts.free.names.${id}`);
const search = shallowRef('');
const groups = computed(() => {
  const wanted = search.value.trim().toLowerCase();
  const found = list.value?.instruments.filter((i) => (pro.value || !i.pro) && nameOf(i).toLowerCase().includes(wanted)) ?? [];
  return KINDS.map((kind) => ({ kind, instruments: found.filter((i) => i.kind === kind) })).filter((g) => g.instruments.length);
});
const places = computed(() => Object.values(list.value?.sources ?? {}).map((s) => ({ ...s, address: `https://github.com/${s.repo}` })));
const there = computed(() => new Map(fonts.files.value.flatMap((f) => (f.free ? [[f.free, f.id] as const] : []))));
const sizeOf = ({ bytes }: FreeInstrument) =>
  new Intl.NumberFormat(locale.value, { style: 'unit', unit: 'megabyte', maximumFractionDigits: 0 }).format(Math.ceil(bytes / 1e6));

const track = computed(() => (typeof route.query.track === 'string' ? route.query.track : undefined));
const show = (font?: string) => ctx.commands.execute('soundfonts.open', { font, trackId: track.value });
let left = false;
onBeforeUnmount(() => (left = true));
async function get(instrument: FreeInstrument): Promise<void> {
  const result = await ctx.commands.execute<string>('soundfonts.getFree', { id: instrument.id });
  if (!result.ok) {
    if (result.error.code !== 'soundfonts.stopped') {
      ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
    }
  } else if (left) {
    ctx.ui.toast({ kind: 'success', text: 'soundfonts.free.ready', params: { name: nameOf(instrument) } });
  } else {
    await show(result.value);
  }
}
</script>

<template>
  <section class="space-y-5 pb-20" data-testid="free-instruments">
    <TwButton variant="ghost" size="sm" data-testid="free-instruments-back" @click="show()">← {{ t('soundfonts.title') }}</TwButton>
    <TwPageHeader :title="t('soundfonts.free.title')" :subtitle="t('soundfonts.free.subtitle')" />
    <TwInput
      v-model="search"
      type="search"
      class="sm:max-w-xs"
      :placeholder="t('soundfonts.free.search')"
      :aria-label="t('soundfonts.free.search')"
      data-testid="free-instruments-search"
    />
    <p v-if="!list" class="opacity-70" role="status">{{ t('soundfonts.loading') }}</p>
    <p v-else-if="!groups.length" class="opacity-70">{{ t('soundfonts.free.nothing') }}</p>
    <section v-for="{ kind, instruments } in groups" :key="kind" class="space-y-2">
      <h2 class="font-semibold">{{ t(`soundfonts.free.kinds.${kind}`) }}</h2>
      <ul class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <TwCard v-for="one in instruments" :key="one.id" as="li" :data-testid="`free-instrument-${one.id}`">
          <div class="flex items-center gap-2">
            <span class="min-w-0 flex-1">
              <span class="block">{{ nameOf(one) }}</span>
              <span class="block text-xs opacity-70">
                {{ there.has(one.id) ? t('soundfonts.free.there') : sizeOf(one) }}
                <template v-if="pro"> · {{ list!.sources[one.from]!.by }}</template>
              </span>
            </span>
            <TwButton
              v-if="loading?.id === one.id"
              variant="ghost"
              size="sm"
              :aria-label="t('soundfonts.free.stopNamed', { name: nameOf(one) })"
              data-testid="free-instrument-stop"
              @click="free.stop()"
              >{{ t('soundfonts.cancel') }}</TwButton
            >
            <TwButton
              v-else-if="there.has(one.id)"
              variant="ghost"
              size="sm"
              :aria-label="t('soundfonts.free.showNamed', { name: nameOf(one) })"
              data-testid="free-instrument-show"
              @click="show(there.get(one.id))"
              >{{ t('soundfonts.free.show') }}</TwButton
            >
            <TwButton
              v-else
              variant="outline"
              size="sm"
              :disabled="!!loading"
              :aria-label="t('soundfonts.free.getNamed', { name: nameOf(one) })"
              data-testid="free-instrument-get"
              @click="get(one)"
              >{{ t('soundfonts.free.get') }}</TwButton
            >
          </div>
          <TwProgress
            v-if="loading?.id === one.id"
            class="mt-2"
            :value="Math.round(loading.done * 100)"
            :max="100"
            :label="t('soundfonts.free.fetching', { name: nameOf(one) })"
          />
        </TwCard>
      </ul>
    </section>
    <div v-if="list" class="text-sm opacity-70">
      <p>{{ t('soundfonts.free.terms') }}</p>
      <ul v-if="pro">
        <li v-for="{ repo, by, address } in places" :key="repo">
          {{ by }}:
          <TwButton variant="bare" class="underline" :href="address" target="_blank" rel="noopener">{{ repo }}</TwButton>
        </li>
      </ul>
    </div>
  </section>
</template>
