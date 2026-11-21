<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useServices } from '@/app/services';
import { tr } from '@/shared/i18n/i18n';
import { useProjectStore } from './projectStore';
import { TwIconButton } from '@/shared/ui';

const { t } = useI18n();
const project = useProjectStore();
const { run } = useServices();

const withStep = (base: string, step?: string) => (step ? `${t(base)}: ${tr(step)}` : t(base));
const undoTitle = computed(() => withStep('nav.undo', project.undoLabel));
const redoTitle = computed(() => withStep('nav.redo', project.redoLabel));
</script>

<template>
  <TwIconButton :label="undoTitle" :disabled="!project.canUndo" @click="run('edit.undo')">↶</TwIconButton>
  <TwIconButton :label="redoTitle" :disabled="!project.canRedo" @click="run('edit.redo')">↷</TwIconButton>
</template>
