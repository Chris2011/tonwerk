/**
 * A MIDI keyboard for the browser: Web MIDI with one input, before the app loads (`page.addInitScript`).
 * `window.midiKeyboard.play(60)` sends what a real keyboard sends – note on (0x90), then note off (0x80).
 */
export function fakeMidiKeyboard(): void {
  const input = { id: 'test-keyboard', name: 'Test keyboard', onmidimessage: null as null | ((e: unknown) => void) };
  const send = (data: number[]) => input.onmidimessage?.({ data: Uint8Array.from(data), timeStamp: performance.now() });
  Object.assign(window, { midiKeyboard: { play: (note: number) => (send([0x90, note, 100]), send([0x80, note, 0])) } });
  Object.defineProperty(navigator, 'requestMIDIAccess', {
    value: async () => ({ inputs: new Map([[input.id, input]]), onstatechange: null }),
  });
}
