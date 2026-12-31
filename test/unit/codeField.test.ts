import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { LINES } from '@/plugins/builtin/format-tonscript/names';
import tonScriptEn from '@/plugins/builtin/format-tonscript/i18n/en.json';
import { paintTonScript, suggestTonScript } from '@/plugins/builtin/format-tonscript/typing';
import { EXAMPLES } from '@/plugins/builtin/live-coding/examples';
import liveEn from '@/plugins/builtin/live-coding/i18n/en.json';
import { CHANGE_NAMES } from '@/plugins/builtin/live-coding/pattern';
import { paintPattern, suggestPattern } from '@/plugins/builtin/live-coding/typing';
import core from '@/shared/i18n/en.json';
import { hintsFor, TwCodeField, type CodePiece } from '@/shared/ui';
import { DRUM_NAMES } from '@/theory/typedNotes';

const painted = (pieces: CodePiece[]) => pieces.map((p) => (p.tone ? `${p.tone}{${p.text}}` : p.text)).join('');
const offered = (hints: ReturnType<typeof suggestPattern>) => hints?.options.map((o) => o.text.trim());

describe('colours', () => {
  it('of patterns', () => {
    expect(painted(paintPattern('drums: kick(3,8) #81*2 .every 4 reverse // hm'))).toBe(
      'name{drums:} kicksign{(}value{3}sign{,}value{8}sign{)} #81sign{*}value{2} name{.every} value{4} name{reverse} remark{// hm}',
    );
    expect(painted(paintPattern('bass: "Am" | g, <c\' r>'))).toBe('name{bass:} quote{"Am"} sign{|} g, sign{<}c\' rsign{>}');
  });
  it('of TonScript', () => {
    expect(painted(paintTonScript('title: 4 seasons // "x"'))).toBe('name{title:} 4 seasons // "x"');
    expect(painted(paintTonScript('c4. (e g)8t~ !mf "Am" | tempo=90 // x'))).toBe(
      'cvalue{4.} sign{(}e gsign{)}value{8t}sign{~} value{!mf} quote{"Am"} sign{|} name{tempo=}value{90} remark{// x}',
    );
  });
  it('lose no letter', () => {
    for (const line of [...Object.values(EXAMPLES).join('\n').split('\n'), '', 'ü "', '((((']) {
      for (const paint of [paintPattern, paintTonScript]) {
        expect(
          paint(line)
            .map((p) => p.text)
            .join(''),
        ).toBe(line);
      }
    }
  });
});

describe('suggestions', () => {
  it('for patterns: what plays, drums on their line, changes', () => {
    expect(offered(suggestPattern('dr', false))).toEqual(['drums:']);
    expect(suggestPattern('', false)).toBeUndefined();
    expect(offered(suggestPattern('', true))).toContain('tempo:');
    expect(offered(suggestPattern('drums: kick [s', false))).toEqual(['snare', 'splash', 'shaker']);
    expect(suggestPattern('drums: kick', false)).toBeUndefined();
    expect(suggestPattern('piano: c', false)).toBeUndefined();
    expect(offered(suggestPattern('piano: c .re', false))).toEqual(['.reverse']);
    expect(offered(suggestPattern('piano: c .every 4 r', false))).toEqual(['reverse']);
    expect(suggestPattern('drums: kick // s', false)).toBeUndefined();
  });
  it('for TonScript: never on a single note', () => {
    expect(suggestTonScript('c', false)).toBeUndefined();
    expect(offered(suggestTonScript('ca', false))).toEqual(['capo:']);
    expect(offered(suggestTonScript('kick4 sn', false))).toEqual(['snare']);
    expect(offered(suggestTonScript('tab: g', false))).toEqual(['guitar']);
    expect(suggestTonScript('words: sna', false)).toBeUndefined();
  });
  it('all say what they mean', () => {
    expect(Object.keys(core.drumNames)).toEqual(Object.keys(DRUM_NAMES));
    expect(Object.keys(tonScriptEn['format-tonscript'].lines)).toEqual(LINES);
    expect(Object.keys(liveEn['live-coding'].hints).sort()).toEqual(['tempo', ...CHANGE_NAMES].sort());
  });
});

describe('TwCodeField', () => {
  const WORDS = [{ text: 'snare' }, { text: 'splash' }];
  function typing(value: string) {
    const wrapper = mount(TwCodeField, {
      attachTo: document.body,
      props: {
        modelValue: value,
        hintsLabel: 'Suggestions',
        suggest: (before: string, all: boolean) => {
          const typed = /\w*$/.exec(before)![0];
          return typed || all ? hintsFor(typed, WORDS) : undefined;
        },
        'onUpdate:modelValue': (text: string) => wrapper.setProps({ modelValue: text }),
      },
    });
    const field = wrapper.get('textarea');
    field.element.setSelectionRange(value.length, value.length);
    return { wrapper, field, options: () => wrapper.findAll('[role=option]').map((o) => o.text()) };
  }

  it('offers while typing; Tab takes the first', async () => {
    const { wrapper, field, options } = typing('kick s');
    expect(options()).toEqual([]);
    await field.trigger('input');
    expect(options()).toEqual(['snare', 'splash']);
    await field.trigger('keydown', { key: 'Tab' });
    expect(field.element.value).toBe('kick snare');
    expect(options()).toEqual([]);
    wrapper.unmount();
  });
  it('Enter is a new line until one is chosen with the arrows', async () => {
    const { wrapper, field, options } = typing('s');
    await field.trigger('keydown', { key: ' ', ctrlKey: true });
    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    field.element.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(false);
    await field.trigger('keydown', { key: ' ', ctrlKey: true });
    await field.trigger('keydown', { key: 'ArrowUp' });
    expect(wrapper.get('[aria-selected=true]').text()).toBe('splash');
    expect(field.attributes('aria-activedescendant')).toBe(wrapper.get('[aria-selected=true]').attributes('id'));
    await field.trigger('keydown', { key: 'Enter' });
    expect(field.element.value).toBe('splash');
    await field.trigger('keydown', { key: 'Escape' });
    expect(options()).toEqual([]);
    wrapper.unmount();
  });
});
