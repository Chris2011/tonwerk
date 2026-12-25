<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { isFolder, MASTER, type PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwDialog, TwInput, TwPageHeader, TwSelect } from '@/shared/ui';
import { KNOWN } from './known';
import { useTell } from './useTell';
import { addressOf, type KeptWam, type Wams } from './wams';

/** Instruments and effects of others: a few known ones, those kept on this device, and in pro mode any address. */
const { ctx, wams } = defineProps<{ ctx: PluginContext; wams: Wams }>();
const { t } = useI18n();
const route = useRoute();
const tell = useTell(ctx);
const pro = computed(() => ctx.services.get('settings').mode() === 'pro');

const tracks = computed(() => ctx.project.get().tracks.filter((tr) => tr.kind === 'audio' || tr.kind === 'instrument' || isFolder(tr)));
const places = computed(() => [
  ...tracks.value.map((tr) => ({ value: tr.id, label: tr.name })),
  { value: MASTER, label: t('wam-host.wholeMix') },
]);
const picked = shallowRef(String(route.query.track ?? ''));
const place = computed({
  get: () => places.value.find((p) => p.value === picked.value)?.value ?? places.value[0]!.value,
  set: (id) => (picked.value = id),
});
const placeName = computed(() => places.value.find((p) => p.value === place.value)!.label);
/** The instrument track one comes from: an instrument is for it, else for a new track. */
const instrumentTrack = computed(() => tracks.value.find((tr) => tr.id === route.query.track && tr.kind === 'instrument'));

const isKept = (url: string) => wams.kept.value.some((w) => w.url === url);
const groups = computed(() =>
  KNOWN.map(({ group, wams: all }) => ({ group, wams: all.filter((w) => !isKept(w.url)) })).filter((g) => g.wams.length),
);

async function run<R>(id: string, params: unknown): Promise<R | undefined> {
  const result = await ctx.commands.execute<R>(id, params);
  if (!result.ok) {
    tell(result.error);
    return undefined;
  }
  return result.value;
}

// code of others runs only after a yes to this address
const asking = shallowRef<{ name: string; url: string }>();
const open = computed({ get: () => !!asking.value, set: (on) => !on && (asking.value = undefined) });
const host = computed(() => asking.value && new URL(asking.value.url).host);
const busy = shallowRef(false);
const address = shallowRef('');
function askFor(name: string, url: string): void {
  try {
    asking.value = { name, url: addressOf(url) };
  } catch (error) {
    tell(error);
  }
}
async function add(): Promise<void> {
  const { url } = asking.value!;
  asking.value = undefined;
  busy.value = true;
  if (await run('wam-host.add', { url })) {
    address.value = '';
  }
  busy.value = false;
}
async function take({ id, instrument }: KeptWam): Promise<void> {
  const taken = await run<{ trackId: string }>('wam-host.take', { id, trackId: instrument ? instrumentTrack.value?.id : place.value });
  if (taken) {
    await run('wam-host.settings', taken);
  }
}
</script>

<template>
  <section class="space-y-6 pb-20" data-testid="wam-host">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('wam-host.back') }}</TwButton>
    <TwPageHeader :title="t('wam-host.title')" :subtitle="t('wam-host.subtitle')" />
    <section v-if="wams.kept.value.length" class="space-y-2" data-testid="wam-host-kept">
      <h2 class="font-semibold">{{ t('wam-host.kept') }}</h2>
      <label v-if="wams.kept.value.some((w) => !w.instrument)" class="flex flex-wrap items-center gap-2 text-sm">
        {{ t('wam-host.place') }}
        <TwSelect v-model="place" size="sm" :options="places" :label="t('wam-host.place')" data-testid="wam-host-place" />
      </label>
      <ul class="grid gap-2 sm:grid-cols-2">
        <TwCard v-for="wam in wams.kept.value" :key="wam.id" as="li" data-testid="wam-host-kept-one">
          <div class="flex flex-wrap items-center gap-2">
            <span class="min-w-0 flex-1">
              <span class="block truncate font-medium">{{ wam.name }}</span>
              <span class="block text-xs opacity-70"
                >{{ t(wam.instrument ? 'wam-host.instrument' : 'wam-host.effect') }} · {{ wam.vendor }}</span
              >
            </span>
            <TwButton variant="primary" size="sm" data-testid="wam-host-take" @click="take(wam)">{{
              wam.instrument && !instrumentTrack
                ? t('wam-host.newTrack')
                : t('wam-host.on', { track: wam.instrument ? instrumentTrack!.name : placeName })
            }}</TwButton>
            <TwButton
              variant="ghost"
              size="sm"
              square
              :aria-label="t('wam-host.removeNamed', { name: wam.name })"
              data-testid="wam-host-remove"
              @click="run('wam-host.remove', { id: wam.id })"
              >✕</TwButton
            >
          </div>
          <p v-if="pro" class="text-xs break-all opacity-70">{{ wam.url }}</p>
        </TwCard>
      </ul>
    </section>
    <form v-if="pro" class="space-y-2" data-testid="wam-host-address" @submit.prevent="askFor(address, address)">
      <h2 class="font-semibold">{{ t('wam-host.address') }}</h2>
      <div class="flex flex-wrap gap-2">
        <TwInput v-model="address" class="min-w-0 flex-1" placeholder="https://…/index.js" :aria-label="t('wam-host.address')" />
        <TwButton type="submit" :disabled="busy || !address.trim()">{{ t('wam-host.add') }}</TwButton>
      </div>
    </form>
    <p v-if="busy" role="status" class="opacity-70">{{ t('wam-host.loading') }}</p>
    <section v-for="{ group, wams: found } in groups" :key="group" class="space-y-2" :data-testid="`wam-host-${group}`">
      <h2 class="font-semibold">{{ t(`wam-host.groups.${group}`) }}</h2>
      <ul class="grid gap-2 sm:grid-cols-2">
        <TwCard v-for="wam in found" :key="wam.id" as="li">
          <div class="flex items-center gap-2">
            <span class="min-w-0 flex-1">
              <span class="block font-medium">{{ wam.name }}</span>
              <span class="block text-sm opacity-70">{{ t(`wam-host.known.${wam.id}`) }}</span>
            </span>
            <TwButton
              variant="outline"
              size="sm"
              :disabled="busy"
              :aria-label="t('wam-host.addNamed', { name: wam.name })"
              data-testid="wam-host-add"
              @click="askFor(wam.name, wam.url)"
              >{{ t('wam-host.add') }}</TwButton
            >
          </div>
        </TwCard>
      </ul>
    </section>
    <TwDialog v-model:open="open" :label="t('wam-host.ask')" :close-label="t('wam-host.cancel')">
      <div v-if="asking" class="space-y-4 p-6" data-testid="wam-host-ask">
        <h3 class="font-display text-xl font-semibold">{{ t('wam-host.ask') }}</h3>
        <p class="break-words">{{ t('wam-host.askText', { name: asking.name, host }) }}</p>
        <TwAlert tone="error">{{ t('wam-host.warning') }}</TwAlert>
        <div class="flex flex-wrap justify-end gap-2">
          <TwButton @click="open = false">{{ t('wam-host.cancel') }}</TwButton>
          <TwButton variant="primary" data-testid="wam-host-yes" @click="add">{{ t('wam-host.load') }}</TwButton>
        </div>
      </div>
    </TwDialog>
  </section>
</template>
