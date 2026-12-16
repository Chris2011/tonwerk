<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwPageHeader } from '@/shared/ui';
import { routesOf } from './routes';

/** Where the sound goes: simple mode in sentences, pro mode as a matrix of tracks and buses whose sends are switched there. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');

const project = computed(() => ctx.project.get());
const effectName = (id: string) => {
  try {
    return (
      ctx.services
        .get('effects')
        .list()
        .find((e) => e.id === id)?.name ?? id
    );
  } catch {
    return id;
  }
};
const routes = computed(() => routesOf(project.value.tracks, effectName));
const buses = computed(() => routes.value.filter((r) => r.bus));

async function run(id: string, params: unknown): Promise<void> {
  const result = await ctx.commands.execute(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
}
/** A cell of the matrix: a send there or not. */
function toggle(trackId: string, busId: string): Promise<void> {
  const send = project.value.tracks.find((tr) => tr.id === trackId)?.sends.find((s) => s.target === busId);
  return send ? run('send.remove', { trackId, id: send.id }) : run('send.add', { trackId, target: busId });
}
const where = (route: (typeof routes.value)[number]) =>
  [route.folder ? `📁 ${route.folder}` : t('routing.master'), ...buses.value.filter((b) => route.sends.has(b.id)).map((b) => b.name)].join(
    ' · ',
  );
</script>

<template>
  <section class="space-y-4 pb-20" data-testid="routing">
    <TwButton variant="ghost" size="sm" to="/mixer">← {{ t('routing.back') }}</TwButton>
    <TwPageHeader :title="t('routing.title')" :subtitle="t(pro ? 'routing.subtitlePro' : 'routing.subtitle')" />
    <p v-if="!routes.length" class="opacity-70">{{ t('routing.empty') }}</p>

    <ul v-else-if="!pro" class="space-y-2" data-testid="routing-list">
      <TwCard v-for="route in routes" :key="route.id" as="li" data-testid="routing-route">
        <p>
          <span class="font-semibold">{{ route.name }}</span> → {{ where(route) }}
        </p>
        <p v-for="key in route.keys" :key="key.effect + key.by" class="text-sm opacity-80">
          {{ t('routing.drivenBy', { effect: t(key.effect), track: key.by }) }}
        </p>
      </TwCard>
    </ul>

    <div v-else class="overflow-x-auto rounded-xl border border-base-300" data-testid="routing-matrix">
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b border-base-300">
            <th scope="col" class="p-2 text-start">{{ t('routing.track') }}</th>
            <th scope="col" class="p-2">{{ t('routing.master') }}</th>
            <th v-for="bus in buses" :key="bus.id" scope="col" class="p-2">{{ bus.name }}</th>
            <th scope="col" class="p-2 text-start">{{ t('routing.keys') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="route in routes" :key="route.id" class="border-b border-base-300 last:border-0">
            <th scope="row" class="p-2 text-start font-semibold">{{ route.name }}</th>
            <td v-if="route.folder" class="p-2 text-center whitespace-nowrap">📁 {{ route.folder }}</td>
            <td v-else class="p-2 text-center" :aria-label="t('routing.toMaster', { name: route.name })">●</td>
            <td v-for="bus in buses" :key="bus.id" class="p-2 text-center">
              <TwButton
                v-if="!route.bus"
                size="xs"
                square
                :variant="route.sends.has(bus.id) ? 'primary' : 'outline'"
                :aria-pressed="route.sends.has(bus.id)"
                :aria-label="t('routing.send', { from: route.name, to: bus.name })"
                data-testid="routing-send"
                @click="toggle(route.id, bus.id)"
                >{{ route.sends.has(bus.id) ? '●' : '' }}</TwButton
              >
            </td>
            <td class="p-2 text-xs">
              <span v-for="key in route.keys" :key="key.effect + key.by" class="block">{{ t(key.effect) }} ← {{ key.by }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
