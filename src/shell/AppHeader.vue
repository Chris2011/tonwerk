<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useServices } from '@/app/services';
import { formatKeybinding } from '@/commands/keybindings';
import { byOrder } from '@/shared/contributions';
import { headerItems } from './headerItems';
import { useSettings } from '@/settings/settingsStore';
import { computed } from 'vue';
import { TwButton, TwIconButton, TwShortcut } from '@/shared/ui';
import AppLogo from './AppLogo.vue';
import MainNav from './MainNav.vue';
import ModeSwitch from '@/settings/ModeSwitch.vue';
import UndoRedoButtons from '@/project/UndoRedoButtons.vue';

const { t } = useI18n();
const settings = useSettings();
const { run } = useServices();
const paletteKey = formatKeybinding('Mod+K');
const items = computed(() => byOrder(headerItems));
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-base-300 bg-base-200/85 pt-[env(safe-area-inset-top)] backdrop-blur">
    <div class="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
      <AppLogo />
      <MainNav />

      <div class="ml-auto flex items-center gap-1.5 sm:gap-2">
        <UndoRedoButtons v-if="settings.mode === 'pro'" />
        <!-- The command list is for everyone (Mod+K works in both modes); undo/redo is a pro tool. -->
        <TwButton class="hidden md:inline-flex" data-testid="open-palette" @click="run('app.palette')">
          {{ t('nav.palette') }}
          <TwShortcut>{{ paletteKey }}</TwShortcut>
        </TwButton>
        <!-- Plugin controls (e.g. the language picker) only from lg up: below, the header would overflow. -->
        <div v-if="items.length" class="hidden items-center gap-2 lg:flex">
          <component :is="item.component" v-for="item in items" :key="item.id" v-bind="item.props" />
        </div>
        <TwIconButton :label="t('help.open')" data-testid="open-help" @click="run('app.help')">?</TwIconButton>
        <ModeSwitch />
        <!-- On phones the theme lives in the settings only, so the header fits 375 px. -->
        <TwIconButton class="hidden sm:inline-flex" :label="t('theme.toggle')" @click="run('app.toggleTheme')">◐</TwIconButton>
      </div>
    </div>
  </header>
</template>
