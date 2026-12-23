<script setup lang="ts">
import TwButton from './TwButton.vue';

/**
 * One entry of TwMenu. With `to` it is a router link (highlighted on its exact route), otherwise a button.
 * Both are a bare TwButton. Attributes such as `role`, `id` or `data-testid` go to the <li>.
 */
const { to, active = false } = defineProps<{ to?: string; active?: boolean }>();
const emit = defineEmits<{ select: [] }>();
</script>

<template>
  <li>
    <TwButton v-if="to" variant="bare" class="pointer-coarse:min-h-11" :to="to" exact-active-class="menu-active"><slot /></TwButton>
    <TwButton
      v-else
      variant="bare"
      class="pointer-coarse:min-h-11"
      tabindex="-1"
      :class="{ 'menu-active': active }"
      @click="emit('select')"
    >
      <slot />
    </TwButton>
  </li>
</template>
