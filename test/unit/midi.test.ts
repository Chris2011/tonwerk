import { describe, expect, it } from 'vitest';
import { MidiInput, parseMidiMessage, type NoteEvent } from '@/input/midiInput';

describe('parseMidiMessage', () => {
  it('reads note on and off on any channel; velocity 0 is a release', () => {
    expect(parseMidiMessage([0x90, 60, 100], 5, 'kbd')).toEqual({ type: 'on', note: 60, velocity: 100, time: 5, deviceId: 'kbd' });
    expect(parseMidiMessage([0x93, 64, 1], 5, 'kbd')?.type).toBe('on'); // channel 4
    expect(parseMidiMessage([0x90, 60, 0], 5, 'kbd')).toMatchObject({ type: 'off', note: 60, velocity: 0 });
    expect(parseMidiMessage([0x80, 60, 64], 5, 'kbd')).toMatchObject({ type: 'off', note: 60 });
  });

  it('ignores everything that is not a note', () => {
    expect(parseMidiMessage([0xb0, 64, 127], 0, 'kbd')).toBeNull(); // sustain pedal
    expect(parseMidiMessage([0xf8], 0, 'kbd')).toBeNull(); // clock
    expect(parseMidiMessage([], 0, 'kbd')).toBeNull();
  });
});

/** Just enough of Web MIDI: inputs that can "send" messages. */
function fakeMidi() {
  const inputs = new Map<string, { id: string; name: string; onmidimessage: ((m: MIDIMessageEvent) => void) | null }>();
  const access = { inputs, onstatechange: null as (() => void) | null };
  const navigatorLike = { requestMIDIAccess: async () => access as unknown as MIDIAccess };
  const send = (id: string, data: number[], timeStamp = 1) =>
    inputs.get(id)!.onmidimessage!({ data: Uint8Array.from(data), timeStamp } as unknown as MIDIMessageEvent);
  const plug = (id: string, name: string) => {
    inputs.set(id, { id, name, onmidimessage: null });
    access.onstatechange?.();
  };
  return { navigatorLike: navigatorLike as unknown as Pick<Navigator, 'requestMIDIAccess'>, send, plug };
}

describe('MidiInput', () => {
  it('collects notes from every input, also from a keyboard plugged in later', async () => {
    const midi = fakeMidi();
    midi.plug('a', 'Stage piano');
    const input = new MidiInput(midi.navigatorLike);
    expect(await input.connect()).toEqual([{ id: 'a', name: 'Stage piano' }]);
    const notes: NoteEvent[] = [];
    let changes = 0;
    input.onNote((n) => notes.push(n));
    input.onDevicesChanged(() => changes++);

    midi.send('a', [0x90, 60, 90]);
    midi.plug('b', 'Pads');
    midi.send('b', [0x99, 36, 120]);
    expect(notes.map((n) => [n.deviceId, n.note, n.type])).toEqual([
      ['a', 60, 'on'],
      ['b', 36, 'on'],
    ]);
    expect(changes).toBe(1);
  });

  it('says so in browsers without Web MIDI or when access is refused', async () => {
    await expect(new MidiInput(undefined).connect()).rejects.toMatchObject({ code: 'input.midiUnsupported' });
    const refused = {
      requestMIDIAccess: async () => {
        throw Object.assign(new Error('no'), { name: 'NotAllowedError' });
      },
    } as unknown as Pick<Navigator, 'requestMIDIAccess'>;
    await expect(new MidiInput(refused).connect()).rejects.toMatchObject({ code: 'input.midiDenied' });
  });
});
