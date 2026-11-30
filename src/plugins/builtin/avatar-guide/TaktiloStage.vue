<script setup lang="ts">
import { useElementVisibility, usePreferredReducedMotion, useRafFn, useResizeObserver } from '@vueuse/core';
import * as THREE from 'three';
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue';
import { createTaktilo, type Pose, type Taktilo } from './figure';

/**
 * Taktilo on a small 3D stage: three.js draws him into a transparent canvas, lit softly from the front. He moves only
 * while the canvas is on screen and not `paused`; with "reduce motion" he stands still in his pose. Without WebGL the slot
 * shows instead.
 */
const {
  pose,
  label,
  paused = false,
  words = 0,
} = defineProps<{
  pose: Pose;
  label: string;
  paused?: boolean;
  /** Counts the words his voice began: each one opens his mouth (lip sync). */
  words?: number;
}>();
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const failed = shallowRef(false);
const visible = useElementVisibility(canvas);
const motion = usePreferredReducedMotion();

let renderer: THREE.WebGLRenderer | undefined;
let taktilo: Taktilo | undefined;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
camera.position.set(0, 1.7, 9.5);
camera.lookAt(0, 1.55, 0);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a6a40, 1.8));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(3, 5, 6);
scene.add(sun);

const draw = () => renderer?.render(scene, camera);
/** Still: the pose reached at once, one picture. */
function still(): void {
  taktilo?.update(2);
  draw();
}

onMounted(() => {
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas.value!, antialias: true, alpha: true });
  } catch {
    failed.value = true;
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  taktilo = createTaktilo();
  taktilo.setPose(pose);
  scene.add(taktilo.object);
  still();
});
watch(
  () => pose,
  (next) => {
    taktilo?.setPose(next);
    if (motion.value === 'reduce' || paused) {
      still();
    }
  },
);
watch(
  () => words,
  () => taktilo?.word(),
);
useResizeObserver(canvas, ([entry]) => {
  const { width, height } = entry!.contentRect;
  if (renderer && width && height) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    draw();
  }
});
const { pause, resume } = useRafFn(
  ({ delta }) => {
    // a long pause (another tab) would make him jump: at most a tenth of a second at once
    taktilo?.update(Math.min(delta, 100) / 1000);
    draw();
  },
  { immediate: false },
);
watch(
  [visible, motion, () => paused],
  ([shown, wanted, held]) => (shown && wanted !== 'reduce' && !held && !failed.value ? resume() : pause()),
  { immediate: true },
);
onBeforeUnmount(() => {
  pause();
  taktilo?.dispose();
  renderer?.dispose();
});
</script>

<template>
  <canvas v-show="!failed" ref="canvas" class="block h-full w-full" role="img" :aria-label="label" data-testid="taktilo" />
  <slot v-if="failed" />
</template>
