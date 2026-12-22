import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { letterOf, staffNote } from './staff';

/** Wrong tries after which the note is named. */
const REVEAL_AFTER = 2;

/**
 * What helps after a wrong note: first which way to go, then the answer. `anyOctave` (singing): the shorter way to
 * the note counts, whatever the octave.
 */
export function noteHint(played: number, target: number, tries: number, anyOctave = false) {
  if (tries >= REVEAL_AFTER) {
    return 'answer';
  }
  const up = (((target - played) % 12) + 12) % 12;
  if (anyOctave) {
    return up <= 6 ? 'higher' : 'lower';
  }
  if (up === 0) {
    return target > played ? 'octaveHigher' : 'octaveLower';
  }
  return target > played ? 'higher' : 'lower';
}

/** The help of an exercise that asks for one note: tell it every wrong note (`missed`), show `help`. */
export function useNoteHint(target: () => number, anyOctave = false) {
  const { t } = useI18n();
  const tries = shallowRef(0);
  const last = shallowRef(0);
  const nameOf = (midi: number) => t(`learn-path.letters.${letterOf(midi)}`) + (staffNote(midi, 'treble').sharp ? '♯' : '');
  function missed(midi: number): void {
    tries.value++;
    last.value = midi;
  }
  const revealed = computed(() => tries.value >= REVEAL_AFTER);
  const help = computed(() =>
    tries.value
      ? t(`learn-path.hint.${noteHint(last.value, target(), tries.value, anyOctave)}`, {
          name: nameOf(revealed.value ? target() : last.value),
        })
      : '',
  );
  return { missed, help, revealed };
}
