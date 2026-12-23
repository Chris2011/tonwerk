import { i18n } from '@/shared/i18n/i18n';
import { isChord } from './chordSymbols';

/**
 * A note or a chord symbol as the language writes it, to show it: "F#3" → "F♯3", "Bm7" → "Hm7" in German. The flat stays
 * "B♭" there, so that nobody takes it for the H. Only for the eye: songs, lessons and commands keep the English names.
 */
export function showNote(text: string): string {
  if (!isChord(text)) {
    return text;
  }
  return text
    .replaceAll('#', '♯')
    .replace(/(?<=(?:^|\/)[A-G])b|b(?=\d)/g, '♭')
    .replace(/(^|\/)B(?!♭)/g, (_, before: string) => before + i18n.global.t('noteB'));
}
