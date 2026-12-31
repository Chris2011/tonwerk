<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { MEMBERS, OF_TRACK } from './typing';

/** What a script can do, each with an example. */
const { t } = useI18n();
const signs = { ...MEMBERS, ...OF_TRACK };
</script>

<template>
  <div class="space-y-3 text-sm" data-testid="script-help">
    <p>{{ t('scripting.help.what') }}</p>
    <dl class="space-y-2">
      <div v-for="(sign, id) in signs" :key="id">
        <dt>
          <code class="break-words">{{ sign }}</code>
        </dt>
        <dd class="opacity-70">{{ t(`scripting.help.${id}`) }}</dd>
      </div>
    </dl>
    <p class="hidden opacity-70 pointer-fine:block">{{ t('scripting.help.keys') }} {{ t('typing.keys') }}</p>
  </div>
</template>
