<script setup lang="ts">
import { computed, nextTick, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { EffectType, PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwPageHeader, TwSegmentedControl } from '@/shared/ui';
import { CHARACTERS, characterOf, type Character } from './chain';

/** The song finished in one step: simple mode a character and a button, pro mode the chain it built, knob by knob. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');
const project = computed(() => ctx.project.get());
const now = computed(() => characterOf(project.value.masterInserts ?? []));
const chosen = shallowRef<Character>(now.value && now.value !== 'own' ? now.value : 'clear');
const options = computed(() => CHARACTERS.map((c) => ({ value: c.id, label: t(`mastering.characters.${c.id}.name`) })));
const effects: readonly EffectType[] = (() => {
  try {
    return ctx.services.get('effects').list();
  } catch {
    return [];
  }
})();
/** The chain on the master, each effect with its knobs in words: "Bass 2 dB". */
const chain = computed(() =>
  (project.value.masterInserts ?? []).map((slot) => {
    const type = effects.find((e) => e.id === slot.effect);
    // "2 dB", but "2:1"
    const knobs = (type?.params ?? []).map((p) =>
      `${t(p.name)} ${slot.params[p.id] ?? p.default}${p.unit?.startsWith(':') ? '' : ' '}${p.unit ?? ''}`.trim(),
    );
    return { id: slot.id, name: type ? t(type.name) : slot.effect, knobs: knobs.join(' · '), bypass: slot.bypass };
  }),
);
/** The loudness to reach (pro mode): the character's own, or one chosen (LUFS). */
const target = shallowRef('own');
const targets = computed(() => [
  { value: 'own', label: t('mastering.targetOwn') },
  ...['-10', '-14', '-16', '-23'].map((value) => ({ value, label: value.replace('-', '−') })),
]);
const busy = shallowRef(false);
/** How loud the song came out, until its mastering changes. */
const loudness = shallowRef<number>();
const canMix = ctx.commands.list().some((c) => c.id === 'mixer.open');

async function run<R>(id: string, params?: unknown): Promise<R | undefined> {
  const result = await ctx.commands.execute<R>(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
  return result.ok ? result.value : undefined;
}
async function master(): Promise<void> {
  busy.value = true;
  loudness.value = undefined;
  const reached = await run<number>('mastering.run', {
    character: chosen.value,
    target: pro.value && target.value !== 'own' ? Number(target.value) : undefined,
  });
  // after the watcher below saw the new chain
  await nextTick();
  loudness.value = reached;
  busy.value = false;
}
watch(
  () => JSON.stringify(project.value.masterInserts),
  () => (loudness.value = undefined),
);
</script>

<template>
  <section class="max-w-xl" data-testid="mastering">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('mastering.back') }}</TwButton>
    <TwPageHeader :title="t('mastering.title', { title: project.title })" :subtitle="t('mastering.subtitle')" />
    <TwCard>
      <div class="space-y-5">
        <div class="space-y-2">
          <p class="text-sm font-semibold">{{ t('mastering.character') }}</p>
          <TwSegmentedControl v-model="chosen" :options="options" :label="t('mastering.character')" test-id-prefix="mastering-character" />
          <p class="text-sm opacity-70">{{ t(`mastering.characters.${chosen}.text`) }}</p>
        </div>
        <div v-if="pro" class="space-y-2">
          <p class="text-sm font-semibold">{{ t('mastering.target') }}</p>
          <TwSegmentedControl v-model="target" :options="targets" :label="t('mastering.target')" test-id-prefix="mastering-target" />
        </div>
        <TwButton variant="primary" size="lg" block :disabled="busy" data-testid="mastering-apply" @click="master">
          {{ t(busy ? 'mastering.busy' : now ? 'mastering.again' : 'mastering.apply') }}
        </TwButton>
        <TwButton
          v-if="now"
          variant="ghost"
          block
          :disabled="busy"
          data-testid="mastering-off"
          @click="run('mastering.set', { character: 'off' })"
        >
          {{ t('mastering.off') }}
        </TwButton>
      </div>
    </TwCard>
    <TwAlert v-if="now" class="mt-4" tone="success" role="status" data-testid="mastering-now">
      <template v-if="loudness !== undefined">{{ t('mastering.loudness', { lufs: loudness.toFixed(1).replace('-', '−') }) }} </template>
      {{ now === 'own' ? t('mastering.own') : t('mastering.now', { name: t(`mastering.characters.${now}.name`) }) }}
    </TwAlert>
    <TwCard v-if="pro && chain.length" class="mt-4" data-testid="mastering-chain">
      <div class="space-y-3">
        <p class="text-sm font-semibold">{{ t('mastering.chain') }}</p>
        <ol class="space-y-2">
          <li v-for="(slot, i) in chain" :key="slot.id" class="text-sm">
            <span class="font-semibold">{{ i + 1 }}. {{ slot.name }}</span>
            <span v-if="slot.bypass" class="opacity-70"> ({{ t('mastering.bypassed') }})</span>
            <p class="opacity-70">{{ slot.knobs }}</p>
          </li>
        </ol>
        <TwButton v-if="canMix" size="sm" variant="outline" data-testid="mastering-mixer" @click="run('mixer.open')">
          {{ t('mastering.inMixer') }}
        </TwButton>
      </div>
    </TwCard>
  </section>
</template>
