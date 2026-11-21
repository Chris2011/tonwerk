import { useEventListener } from '@vueuse/core';
import type { Disposable } from '@/shared/events';
import { toDisposable } from '@/shared/events';
import type { CommandRegistry } from './registry';

export interface KeyChord {
  key: string;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  meta: boolean;
}

export const isMac = (): boolean => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform ?? '');

const KEY_ALIASES: Record<string, string> = { esc: 'escape', space: ' ', plus: '+', del: 'delete' };

/** Parses `Mod+Shift+P`. `Mod` is Meta on macOS, Ctrl elsewhere. */
export function parseKeybinding(binding: string, mac = isMac()): KeyChord {
  const chord: KeyChord = { key: '', ctrl: false, shift: false, alt: false, meta: false };
  for (const raw of binding.split('+').map((p) => p.trim().toLowerCase())) {
    if (raw === 'mod') {
      chord[mac ? 'meta' : 'ctrl'] = true;
    } else if (raw === 'ctrl' || raw === 'control') {
      chord.ctrl = true;
    } else if (raw === 'shift') {
      chord.shift = true;
    } else if (raw === 'alt' || raw === 'option') {
      chord.alt = true;
    } else if (raw === 'meta' || raw === 'cmd') {
      chord.meta = true;
    } else {
      chord.key = KEY_ALIASES[raw] ?? raw;
    }
  }
  return chord;
}

type KeyLike = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey'>;

export function matches(event: KeyLike, chord: KeyChord): boolean {
  return (
    event.key.toLowerCase() === chord.key &&
    event.ctrlKey === chord.ctrl &&
    event.shiftKey === chord.shift &&
    event.altKey === chord.alt &&
    event.metaKey === chord.meta
  );
}

export function formatKeybinding(binding: string, mac = isMac()): string {
  const c = parseKeybinding(binding, mac);
  const key = c.key === ' ' ? 'Space' : c.key.length === 1 ? c.key.toUpperCase() : c.key[0]!.toUpperCase() + c.key.slice(1);
  if (mac) {
    return `${c.ctrl ? '⌃' : ''}${c.alt ? '⌥' : ''}${c.shift ? '⇧' : ''}${c.meta ? '⌘' : ''}${key}`;
  }
  return [c.ctrl && 'Ctrl', c.alt && 'Alt', c.shift && 'Shift', c.meta && 'Win', key].filter(Boolean).join('+');
}

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/** Runs the matching command on keydown. Plain keys are ignored while typing in a text field. */
export function installKeybindings(commands: CommandRegistry, target: Window = window): Disposable {
  const onKey = (event: KeyboardEvent) => {
    for (const spec of commands.list()) {
      const bindings = spec.keybinding ? [spec.keybinding].flat() : [];
      for (const binding of bindings) {
        const chord = parseKeybinding(binding);
        if (!matches(event, chord)) {
          continue;
        }
        if (isTyping(event.target) && !chord.ctrl && !chord.meta) {
          continue;
        }
        if (!commands.isEnabled(spec.id)) {
          continue;
        }
        event.preventDefault();
        void commands.execute(spec.id);
        return;
      }
    }
  };
  return toDisposable(useEventListener(target, 'keydown', onKey));
}
