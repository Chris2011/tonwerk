import { afterEach, describe, expect, it, vi } from 'vitest';
import { createVoice, pickVoice, type Speech } from '@/plugins/builtin/avatar-guide/voice';

const voice = (name: string, lang: string, localService = true, isDefault = false) =>
  ({ name, lang, localService, default: isDefault, voiceURI: name }) as SpeechSynthesisVoice;
const VOICES = [
  voice('Google Deutsch', 'de-DE', false),
  voice('Anna', 'de-AT'),
  voice('Katja', 'de-DE'),
  voice('Zira', 'en-US', true, true),
  voice('Hazel', 'en_GB'),
];

/** The browser's speech: speaking starts at once, says each word, and ends. */
class FakeUtterance {
  voice?: SpeechSynthesisVoice;
  lang = '';
  onstart?: () => void;
  onboundary?: (event: { name: string }) => void;
  onend?: () => void;
  onerror?: () => void;
  constructor(public text: string) {}
}
function fakeSpeech(voices = VOICES) {
  const said: FakeUtterance[] = [];
  const speech: Speech = {
    getVoices: () => voices,
    speak: (u) => {
      const utterance = u as unknown as FakeUtterance;
      said.push(utterance);
      utterance.onstart?.();
      utterance.text.split(' ').forEach(() => utterance.onboundary?.({ name: 'word' }));
    },
    cancel: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  return { speech, said };
}

afterEach(() => vi.unstubAllGlobals());

describe('Taktilo’s voice', () => {
  it('picks a voice of this device for the language – never a network voice', () => {
    expect(pickVoice(VOICES, 'de-DE')?.name).toBe('Katja');
    expect(pickVoice(VOICES, 'de')?.name).toBe('Anna');
    expect(pickVoice(VOICES, 'en-GB')?.name).toBe('Hazel');
    expect(pickVoice(VOICES, 'en')?.name).toBe('Zira');
    expect(pickVoice([voice('Google Deutsch', 'de-DE', false)], 'de')).toBeUndefined();
    expect(pickVoice(VOICES, 'fr')).toBeUndefined();
  });

  it('speaks with it, tells every word, and is quiet without a local voice', () => {
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    const { speech, said } = fakeSpeech();
    const words = vi.fn();
    const taktilo = createVoice(() => 'de', speech);
    expect(taktilo.available()).toBe(true);
    taktilo.speak('Hallo, ich bin Taktilo!', words);
    expect(said[0]).toMatchObject({ text: 'Hallo, ich bin Taktilo!', lang: 'de-AT' });
    expect(words).toHaveBeenCalledTimes(4);
    expect(taktilo.speaking.value).toBe(true);
    said[0]!.onend!();
    expect(taktilo.speaking.value).toBe(false);

    const none = fakeSpeech([voice('Google Deutsch', 'de-DE', false)]);
    const quiet = createVoice(() => 'de', none.speech);
    expect(quiet.available()).toBe(false);
    quiet.speak('Hallo');
    expect(none.said).toEqual([]);
    expect(createVoice(() => 'de', undefined).available()).toBe(false);
  });
});
