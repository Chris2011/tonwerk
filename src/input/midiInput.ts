import { AppError } from '@/shared/errors';
import { Emitter, type Disposable } from '@/shared/events';

/** A key pressed or released on a MIDI keyboard (or e-drum pad). */
export interface NoteEvent {
  type: 'on' | 'off';
  /** MIDI note number, 60 = middle C. */
  note: number;
  /** 0 … 127; 0 for releases. */
  velocity: number;
  /** Event time on the page clock (ms, like `performance.now()`). */
  time: number;
  deviceId: string;
}

export interface MidiDevice {
  id: string;
  name: string;
}

/** Note on/off from a raw MIDI message; other messages (controllers, clock …) are ignored. */
export function parseMidiMessage(data: ArrayLike<number>, time: number, deviceId: string): NoteEvent | null {
  const [status = 0, note = 0, velocity = 0] = Array.from(data);
  const kind = status & 0xf0;
  // A "note on" with velocity 0 is how many keyboards send "note off".
  if (kind === 0x90 && velocity > 0) {
    return { type: 'on', note, velocity, time, deviceId };
  }
  if (kind === 0x80 || kind === 0x90) {
    return { type: 'off', note, velocity: 0, time, deviceId };
  }
  return null;
}

/** What plugins use of MIDI (the `input` service's `midi`). */
export interface MidiInputApi {
  /** False in browsers without Web MIDI (Safari, iPad): use the on-screen keyboard there. */
  supported(): boolean;
  /** Asks for access (call from a click) and listens to every MIDI input from now on. */
  connect(): Promise<MidiDevice[]>;
  devices(): MidiDevice[];
  onNote(listener: (event: NoteEvent) => void): Disposable;
  onDevicesChanged(listener: () => void): Disposable;
}

const ERROR_CODES: Record<string, string> = { NotAllowedError: 'input.midiDenied', SecurityError: 'input.midiDenied' };

/** Web MIDI: every input's notes in one stream, devices plugged in later included. */
export class MidiInput implements MidiInputApi {
  private access?: MIDIAccess;
  private readonly notes = new Emitter<NoteEvent>();
  private readonly changed = new Emitter<void>();

  constructor(private readonly navigatorLike: Pick<Navigator, 'requestMIDIAccess'> | undefined = globalThis.navigator) {}

  supported(): boolean {
    return typeof this.navigatorLike?.requestMIDIAccess === 'function';
  }

  async connect(): Promise<MidiDevice[]> {
    if (!this.supported()) {
      throw new AppError('input.midiUnsupported', 'This browser has no Web MIDI');
    }
    if (!this.access) {
      try {
        this.access = await this.navigatorLike!.requestMIDIAccess({ sysex: false });
      } catch (error) {
        const name = error instanceof Error ? error.name : '';
        throw new AppError(ERROR_CODES[name] ?? 'input.midiFailed', `MIDI access failed: ${name || String(error)}`, { detail: name });
      }
      this.access.onstatechange = () => {
        this.listen();
        this.changed.emit();
      };
      this.listen();
    }
    return this.devices();
  }

  devices(): MidiDevice[] {
    return this.access ? [...this.access.inputs.values()].map((input) => ({ id: input.id, name: input.name ?? input.id })) : [];
  }

  onNote(listener: (event: NoteEvent) => void): Disposable {
    return this.notes.on(listener);
  }

  onDevicesChanged(listener: () => void): Disposable {
    return this.changed.on(listener);
  }

  /** (Re)attaches to every input; setting the handler again is harmless. */
  private listen(): void {
    for (const input of this.access?.inputs.values() ?? []) {
      input.onmidimessage = (message: MIDIMessageEvent) => {
        const event = message.data && parseMidiMessage(message.data, message.timeStamp, input.id);
        if (event) {
          this.notes.emit(event);
        }
      };
    }
  }
}
