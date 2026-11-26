import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { pianoKeys } from '@/shared/ui/pianoKeys';
import TwPianoKeyboard from '@/shared/ui/TwPianoKeyboard.vue';

describe('pianoKeys', () => {
  it('one octave from middle C: 8 white keys, 5 black ones between them', () => {
    const { keys, whiteCount } = pianoKeys(60, 72);
    expect(whiteCount).toBe(8);
    expect(keys.filter((k) => k.kind === 'black').map((k) => k.name)).toEqual(['C#4', 'D#4', 'F#4', 'G#4', 'A#4']);
    // C# sits on the border between C and D, F# between F and G.
    expect(keys.find((k) => k.name === 'C#4')!.x).toBeCloseTo(0.7, 10);
    expect(keys.find((k) => k.name === 'F#4')!.x).toBeCloseTo(3.7, 10);
    expect(keys.at(-1)).toMatchObject({ name: 'C5', kind: 'white', x: 7 });
  });
});

describe('TwPianoKeyboard', () => {
  it('reports presses and releases, once per touch, also from the keyboard', async () => {
    const wrapper = mount(TwPianoKeyboard, { props: { label: 'Piano', from: 60, to: 64 } });
    const c = wrapper.get('[data-midi="60"]');
    await c.trigger('pointerdown');
    await c.trigger('pointerdown'); // a second finger on the same key
    await c.trigger('pointerup');
    await c.trigger('pointerleave'); // already released
    const e = wrapper.get('[data-midi="64"]');
    await e.trigger('keydown', { key: ' ' });
    await e.trigger('keydown', { key: ' ', repeat: true });
    await e.trigger('keyup', { key: ' ' });
    expect(wrapper.emitted('noteOn')).toEqual([[60], [64]]);
    expect(wrapper.emitted('noteOff')).toEqual([[60], [64]]);
  });

  it('names the keys for screen readers and lights pressed and marked keys', () => {
    const wrapper = mount(TwPianoKeyboard, { props: { label: 'Piano', from: 60, to: 64, pressed: [62], marked: [64] } });
    expect(wrapper.get('[data-midi="61"]').attributes('aria-label')).toBe('C#4');
    expect(wrapper.get('[data-midi="62"]').attributes('aria-pressed')).toBe('true');
    expect(wrapper.get('[data-midi="62"]').classes()).toContain('bg-primary');
    expect(wrapper.get('[data-midi="64"]').classes()).toContain('bg-accent');
    expect(wrapper.get('[data-midi="60"]').text()).toBe('C4'); // only Cs are named by default
    expect(wrapper.get('[data-midi="62"]').text()).toBe('');
  });

  it('shows finger numbers on the keys it is given', () => {
    const wrapper = mount(TwPianoKeyboard, { props: { label: 'E minor', from: 60, to: 72, fingers: { 64: 1, 67: 3, 71: 5 } } });
    expect(wrapper.get('[data-midi="67"] [data-finger]').text()).toBe('3');
    expect(wrapper.find('[data-midi="60"] [data-finger]').exists()).toBe(false);
  });
});
