<script setup lang="ts">
/**
 * An icon from an SVG file, in the text colour around it: the file is a mask, so only its shape counts – one
 * colour, and nothing in the file runs (safe for icons from plugins of others). Decorative: name what it stands for in
 * the text next to it.
 */
const { src, size = 'md' } = defineProps<{ src: string; size?: 'sm' | 'md' | 'lg' | 'xl' }>();

const SIZES = { sm: 'size-4', md: 'size-6', lg: 'size-8', xl: 'size-16' } as const;
// longhands, with the prefix older Safari (iPad) needs
const MASK = { size: 'contain', repeat: 'no-repeat', position: 'center' };
// a CSS string (JSON's quoting is valid CSS): Vite inlines small SVGs as data addresses with ' in them
const style = (address: string) => {
  const url = `url(${JSON.stringify(address)})`;
  return {
    maskImage: url,
    maskSize: MASK.size,
    maskRepeat: MASK.repeat,
    maskPosition: MASK.position,
    WebkitMaskImage: url,
    WebkitMaskSize: MASK.size,
    WebkitMaskRepeat: MASK.repeat,
    WebkitMaskPosition: MASK.position,
  };
};
</script>

<template>
  <span class="inline-block shrink-0 bg-current" :class="SIZES[size]" :style="style(src)" aria-hidden="true" />
</template>
