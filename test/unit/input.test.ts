import { describe, expect, it, vi } from 'vitest';
import { AudioEngine } from '@/audio/audioEngine';
import { AudioInput, RAW_CONSTRAINTS } from '@/input/audioInput';
import { measureLevel } from '@/input/levelMeter';
import { startInput } from '@/input/startInput';
import { getService } from '@/plugin-host/serviceRegistry';

function fakeAudio() {
  const sources: { connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }[] = [];
  const splitters: { connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }[] = [];
  const ctx = {
    destination: {},
    createGain: () => ({ connect: vi.fn(), gain: { value: 1 } }),
    createMediaStreamSource: () => {
      const s = { connect: vi.fn(), disconnect: vi.fn() };
      sources.push(s);
      return s;
    },
    createChannelSplitter: () => {
      const s = { connect: vi.fn(), disconnect: vi.fn() };
      splitters.push(s);
      return s;
    },
  };
  return { engine: new AudioEngine(() => ctx as unknown as AudioContext), sources, splitters };
}

function fakeStream(deviceId: string, channelCount = 1) {
  const track = { stop: vi.fn(), getSettings: () => ({ deviceId, channelCount }) };
  return { track, stream: { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream };
}

function fakeMedia(result: (constraints: MediaStreamConstraints) => MediaStream | Error) {
  return {
    getUserMedia: vi.fn(async (c: MediaStreamConstraints) => {
      const r = result(c);
      if (r instanceof Error) {
        throw r;
      }
      return r;
    }),
    enumerateDevices: vi.fn(async () => [
      { kind: 'audioinput', deviceId: 'mic', label: 'USB mic' },
      { kind: 'videoinput', deviceId: 'cam', label: 'Camera' },
    ]),
    addEventListener: vi.fn(),
  } as unknown as MediaDevices & { getUserMedia: ReturnType<typeof vi.fn>; addEventListener: ReturnType<typeof vi.fn> };
}

const named = (name: string) => Object.assign(new Error(name), { name });

describe('AudioInput', () => {
  it('asks for the raw signal and shares one stream until the last user releases', async () => {
    const { engine } = fakeAudio();
    const { stream, track } = fakeStream('mic');
    const media = fakeMedia(() => stream);
    const input = new AudioInput(engine, media);

    const tuner = await input.acquire();
    const analysis = await input.acquire();
    expect(media.getUserMedia).toHaveBeenCalledTimes(1);
    expect(media.getUserMedia.mock.calls[0]![0]).toEqual({ audio: RAW_CONSTRAINTS });
    expect(RAW_CONSTRAINTS).toMatchObject({ echoCancellation: false, noiseSuppression: false, autoGainControl: false });
    expect(tuner.source).toBe(analysis.source);
    expect(tuner.deviceId).toBe('mic');

    tuner.dispose();
    tuner.dispose(); // twice is harmless
    expect(track.stop).not.toHaveBeenCalled();
    analysis.dispose();
    expect(track.stop).toHaveBeenCalled();
    expect(input.open).toBe(false);
  });

  it('switches the device without changing the node users are connected to', async () => {
    const { engine, sources } = fakeAudio();
    const media = fakeMedia(
      (c) => fakeStream(((c.audio as MediaTrackConstraints).deviceId as { exact: string })?.exact ?? 'default').stream,
    );
    const input = new AudioInput(engine, media);
    const first = await input.acquire();
    const second = await input.acquire({ deviceId: 'usb' });
    expect(second.source).toBe(first.source);
    expect(second.deviceId).toBe('usb');
    expect(sources[0]!.disconnect).toHaveBeenCalled();
  });

  it('turns browser errors into error codes', async () => {
    const { engine } = fakeAudio();
    const cases = [
      ['NotAllowedError', 'input.denied'],
      ['NotFoundError', 'input.noDevice'],
      ['NotReadableError', 'input.busy'],
      ['WeirdError', 'input.failed'],
    ];
    for (const [name, code] of cases) {
      const input = new AudioInput(
        engine,
        fakeMedia(() => named(name!)),
      );
      await expect(input.acquire()).rejects.toMatchObject({ code });
    }
    await expect(new AudioInput(engine, undefined).acquire()).rejects.toMatchObject({ code: 'input.unsupported' });
  });

  it('lists only audio inputs and reads the permission', async () => {
    const { engine } = fakeAudio();
    const permissions = { query: vi.fn(async () => ({ state: 'granted' })) } as unknown as Permissions;
    const input = new AudioInput(
      engine,
      fakeMedia(() => fakeStream('mic').stream),
      permissions,
    );
    expect(await input.listDevices()).toEqual([{ id: 'mic', label: 'USB mic' }]);
    expect(await input.permission()).toBe('granted');
    const failing = { query: vi.fn(async () => Promise.reject(new TypeError('unknown name'))) } as unknown as Permissions;
    expect(await new AudioInput(engine, undefined, failing).permission()).toBe('unknown');
  });
});

describe('AudioInput channels and devices', () => {
  it('gives each user the channel it asks for, fed from a splitter that survives device switches', async () => {
    const { engine, splitters } = fakeAudio();
    const media = fakeMedia(() => fakeStream('interface', 2).stream);
    const input = new AudioInput(engine, media);
    const guitar = await input.acquire({ channel: 1 }); // input 2 of an audio interface
    const mix = await input.acquire();
    expect(guitar.channels).toBe(2);
    expect(guitar.source).not.toBe(mix.source);
    expect(splitters[0]!.connect).toHaveBeenCalledWith(guitar.source, 1);

    await input.acquire({ deviceId: 'other', channel: 1 }); // a new stream: the same bus is fed again
    expect(splitters[1]!.connect).toHaveBeenCalledWith(guitar.source, 1);
  });

  it('falls back to the default input when the chosen device is gone', async () => {
    const { engine } = fakeAudio();
    const media = fakeMedia((c) =>
      (c.audio as MediaTrackConstraints).deviceId ? named('OverconstrainedError') : fakeStream('default').stream,
    );
    const handle = await new AudioInput(engine, media).acquire({ deviceId: 'unplugged-usb' });
    expect(handle.deviceId).toBe('default');
    expect(media.getUserMedia).toHaveBeenCalledTimes(2);
  });

  it('tells listeners when devices are plugged in or removed', () => {
    const { engine } = fakeAudio();
    const media = fakeMedia(() => fakeStream('mic').stream);
    const input = new AudioInput(engine, media);
    const calls: number[] = [];
    input.onDevicesChanged(() => calls.push(1));
    const [event, handler] = media.addEventListener.mock.calls[0]!;
    expect(event).toBe('devicechange');
    (handler as () => void)();
    expect(calls).toHaveLength(1);
  });
});

describe('input service', () => {
  it('lets only plugins with the audio-input permission open the microphone', async () => {
    const { engine } = fakeAudio();
    let stored: number | null = 42;
    const service = startInput(engine, { get: () => stored, set: (ms) => (stored = ms) });
    const manifest = { id: 'quiet', name: 'quiet', version: '1.0.0', apiVersion: 1 };
    const denied = getService('input', manifest);
    await expect(denied.input.acquire()).rejects.toMatchObject({ code: 'input.notPermitted', params: { id: 'quiet' } });
    // Measuring needs the microphone too; reading the stored value does not.
    await expect(denied.latency.measure()).rejects.toMatchObject({ code: 'input.notPermitted' });
    expect(denied.latency.ms()).toBe(42);
    const allowed = getService('input', { ...manifest, permissions: ['audio-input'] });
    expect(allowed.input).toBe(service.input);
    expect(allowed.latency).toBe(service.latency);
    // MIDI is a permission of its own.
    await expect(allowed.midi.connect()).rejects.toMatchObject({ code: 'input.midiNotPermitted' });
    expect(getService('input', { ...manifest, permissions: ['midi'] }).midi).toBe(service.midi);
  });
});

describe('measureLevel', () => {
  it('computes RMS, peak, dBFS and clipping', () => {
    const sine = Float32Array.from({ length: 4800 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 440 * i) / 48000));
    const level = measureLevel(sine);
    expect(level.rms).toBeCloseTo(0.5 / Math.SQRT2, 3);
    expect(level.peak).toBeCloseTo(0.5, 3);
    expect(level.db).toBeCloseTo(-9.03, 1);
    expect(level.clipping).toBe(false);
    expect(measureLevel([1, -1]).clipping).toBe(true);
    expect(measureLevel(new Float32Array(16)).db).toBe(-Infinity);
  });
});
