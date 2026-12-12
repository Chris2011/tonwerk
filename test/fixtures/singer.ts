/**
 * A singer as the microphone, before the app loads (`page.addInitScript`): `getUserMedia` gives a generated voice the
 * test controls – `window.singer.sing(60, 12)` sings middle C 12 cents sharp, `window.singer.quiet()` stops. Unlike
 * Chrome's fake microphone (one file in a loop) it can answer a task that is chosen at random.
 */
export function fakeSinger(): void {
  let voice: { osc: OscillatorNode; level: GainNode } | undefined;
  Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
    configurable: true,
    value: async () => {
      const ctx = new AudioContext();
      await ctx.resume();
      const osc = ctx.createOscillator();
      // a sawtooth through a low-pass: many partials, like a voice, the fundamental the loudest
      osc.type = 'sawtooth';
      const throat = ctx.createBiquadFilter();
      throat.type = 'lowpass';
      throat.frequency.value = 1200;
      const level = ctx.createGain();
      level.gain.value = 0;
      const out = ctx.createMediaStreamDestination();
      osc.connect(throat).connect(level).connect(out);
      osc.start();
      voice = { osc, level };
      return out.stream;
    },
  });
  Object.assign(window, {
    singer: {
      sing(midi: number, cents = 0) {
        voice!.osc.frequency.value = 440 * 2 ** ((midi - 69 + cents / 100) / 12);
        voice!.level.gain.value = 0.3;
      },
      quiet() {
        if (voice) {
          voice.level.gain.value = 0;
        }
      },
    },
  });
}

/** The MIDI note of a name as the app shows it: `A♯3`, `C4`. */
export function midiOfName(text: string): number {
  const match = /([A-G])(♯?)(-?\d+)/.exec(text);
  if (!match) {
    throw new Error(`No note in "${text}"`);
  }
  const steps: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  return steps[match[1]!]! + (match[2] ? 1 : 0) + 12 * (Number(match[3]) + 1);
}
