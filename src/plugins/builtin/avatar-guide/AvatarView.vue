<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwCard, TwPageHeader, TwSegmentedControl } from '@/shared/ui';
import { POSES, type Pose } from './figure';
import TaktiloStage from './TaktiloStage.vue';

/** Meet Taktilo: the guide in 3D, in each of his poses. */
const { t } = useI18n();
const pose = shallowRef<Pose>('idle');
const options = computed(() => POSES.map((value) => ({ value, label: t(`avatar-guide.poses.${value}`) })));
</script>

<template>
  <section class="mx-auto max-w-3xl space-y-6" data-testid="avatar-guide">
    <TwPageHeader :title="t('avatar-guide.page.title')" :subtitle="t('avatar-guide.page.subtitle')" />
    <TwCard>
      <div class="h-80">
        <TaktiloStage :pose="pose" :label="t('avatar-guide.page.figure', { pose: t(`avatar-guide.poses.${pose}`) })">
          <p class="opacity-70">{{ t('avatar-guide.page.noWebGl') }}</p>
        </TaktiloStage>
      </div>
      <div class="flex justify-center overflow-x-auto">
        <TwSegmentedControl v-model="pose" :options="options" :label="t('avatar-guide.page.pose')" test-id-prefix="avatar-pose" />
      </div>
    </TwCard>
    <p class="opacity-80">{{ t('avatar-guide.page.about') }}</p>
  </section>
</template>
