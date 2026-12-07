<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { toAppError, type AppError } from '@/shared/errors';
import { errorText } from '@/shared/i18n/i18n';
import { TwAlert, TwBadge, TwButton, TwDialog, TwInput } from '@/shared/ui';
import { readPackage, type PackagePreview } from './pluginPackages';
import { usePluginList } from './usePluginList';

/**
 * Installs a plugin package from its address (ADR-006): reads its package.json – nothing runs yet –, shows what it is
 * and what it may use, and installs it only once the user agreed. The plugin portal links here with the address
 * (`/plugins?install=<address>`): the same check and question, nothing installs by itself.
 */
const { t } = useI18n();
const { plugins, install } = usePluginList();

const address = ref('');
const preview = shallowRef<PackagePreview>();
const error = shallowRef<AppError>();
const busy = ref(false);
const open = computed({ get: () => !!preview.value, set: (value) => !value && (preview.value = undefined) });
/** The version installed now, when this is an update. */
const installed = computed(() => plugins.value.find((p) => p.manifest.id === preview.value?.id)?.manifest.version);

async function check() {
  error.value = undefined;
  busy.value = true;
  try {
    preview.value = await readPackage(address.value);
  } catch (caught) {
    error.value = toAppError(caught, 'plugin.download');
  } finally {
    busy.value = false;
  }
}

// from the portal's "Install in Tonwerk": take the address, check it, and drop it from the address bar
const route = useRoute();
const router = useRouter();
onMounted(() => {
  const given = route.query.install;
  if (typeof given === 'string' && given) {
    address.value = given;
    void router.replace({ query: {} });
    void check();
  }
});

async function confirm() {
  const url = preview.value!.url;
  busy.value = true;
  const result = await install(url);
  busy.value = false;
  preview.value = undefined;
  if (result.ok) {
    address.value = '';
  } else {
    error.value = result.error;
  }
}
</script>

<template>
  <section class="space-y-3" data-testid="plugin-install">
    <h2 class="font-display text-xl font-semibold">{{ t('plugins.install.title') }}</h2>
    <p class="text-sm opacity-70">{{ t('plugins.install.hint') }}</p>
    <form class="flex flex-wrap gap-2" @submit.prevent="check">
      <label class="min-w-0 flex-1">
        <span class="sr-only">{{ t('plugins.install.address') }}</span>
        <TwInput v-model="address" :placeholder="t('plugins.install.placeholder')" data-testid="plugin-install-address" />
      </label>
      <TwButton type="submit" variant="primary" :disabled="busy || !address.trim()" data-testid="plugin-install-check">
        {{ t('plugins.install.check') }}
      </TwButton>
    </form>
    <TwAlert v-if="error" tone="error">{{ errorText(error) }}</TwAlert>

    <TwDialog v-model:open="open" :label="t('plugins.install.confirmTitle')" :close-label="t('plugins.install.cancel')">
      <div v-if="preview" class="space-y-4 p-6" data-testid="plugin-install-confirm">
        <h3 class="font-display text-xl font-semibold">{{ t('plugins.install.confirmTitle') }}</h3>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt class="opacity-70">{{ t('plugins.install.name') }}</dt>
          <dd class="font-medium">{{ preview.name }}</dd>
          <dt class="opacity-70">{{ t('plugins.install.version') }}</dt>
          <dd>{{ installed ? t('plugins.install.update', { from: installed, to: preview.version }) : preview.version }}</dd>
          <dt class="opacity-70">{{ t('plugins.install.from') }}</dt>
          <dd class="break-all">{{ preview.url }}</dd>
          <dt class="opacity-70">{{ t('plugins.install.permissions') }}</dt>
          <dd class="flex flex-wrap gap-1">
            <TwBadge v-for="p in preview.permissions" :key="p" tone="primary">{{ t(`plugins.permission.${p}`) }}</TwBadge>
            <span v-if="!preview.permissions.length">{{ t('plugins.install.nothing') }}</span>
          </dd>
        </dl>
        <TwAlert tone="error">{{ t('plugins.install.warning') }}</TwAlert>
        <div class="flex flex-wrap justify-end gap-2">
          <TwButton @click="open = false">{{ t('plugins.install.cancel') }}</TwButton>
          <TwButton variant="primary" :disabled="busy" data-testid="plugin-install-confirm-button" @click="confirm">
            {{ installed ? t('plugins.install.doUpdate') : t('plugins.install.do') }}
          </TwButton>
        </div>
      </div>
    </TwDialog>
  </section>
</template>
