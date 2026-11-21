import type { ServiceMap } from '@/plugin-api';

type AudioEngine = ServiceMap['audio']['engine'];

const DURATION_S = 1.8;

/** Plays a plucked-sounding reference note through the master bus (manual mode: "this is how A2 sounds"). */
export function playReferenceTone(engine: AudioEngine, frequency: number): void {
  const ctx = engine.context;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = frequency;
  env.gain.setValueAtTime(0.0001, now);
  env.gain.exponentialRampToValueAtTime(0.4, now + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, now + DURATION_S);
  osc.connect(env).connect(engine.master);
  osc.start(now);
  osc.stop(now + DURATION_S);
}
