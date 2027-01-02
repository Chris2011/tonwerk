/** How far (s) an attack may lie from where a beat is due and still be heard as on it, when the pulse is sought. */
const NEAR = 0.02;

/** A pulse a minute is sought between these, and where several fit, the one nearest the middle wins. */
const SLOWEST = 60;
const FASTEST = 180;
const MIDDLE = 120;

/** A recording that sounds this soon (s) was cut at its first note: nothing quiet comes before it, so no attack is heard. */
const AT_ONCE = 0.05;

/** The attacks (seconds) with the first note of a recording that begins with it. */
export function withStart(attacks: readonly number[], channels: readonly Float32Array[], rate: number): number[] {
  const peak = channels.reduce((most, channel) => channel.reduce((a, v) => Math.max(a, Math.abs(v)), most), 0);
  const starts = channels.map((channel) => channel.findIndex((v) => Math.abs(v) > peak / 10)).filter((at) => at >= 0);
  const start = Math.min(...starts) / rate;
  return start < AT_ONCE ? [start, ...attacks.filter((at) => at > start + AT_ONCE)] : [...attacks];
}

/**
 * The beats of a take played without a click (seconds): the steady pulse that most attacks keep, then followed beat by
 * beat – each pulled to an attack close to where it is due, so the pulse drifts with the player. Fewer than three
 * attacks: none.
 */
export function beatsOf(attacks: readonly number[]): number[] {
  const last = attacks.at(-1);
  if (attacks.length < 3 || last === undefined) {
    return [];
  }
  // how well a period fits: for each attack, is there one a period later
  const fit = (period: number) =>
    attacks.reduce((sum, a) => {
      const miss = Math.min(...attacks.map((b) => Math.abs(b - a - period)));
      return sum + Math.exp(-((miss / NEAR) ** 2) / 2);
    }, 0);
  const scores: { bpm: number; score: number }[] = [];
  for (let bpm = SLOWEST; bpm <= FASTEST; bpm += 0.5) {
    scores.push({ bpm, score: fit(60 / bpm) });
  }
  const best = Math.max(...scores.map((s) => s.score));
  // half and double the pulse fit as well: of the peaks that fit nearly as well, the one nearest the middle
  const peaks = scores.filter(
    (s, i) => s.score >= 0.85 * best && s.score >= (scores[i - 1]?.score ?? 0) && s.score >= (scores[i + 1]?.score ?? 0),
  );
  const pulse = peaks.reduce((a, b) => (Math.abs(Math.log2(b.bpm / MIDDLE)) < Math.abs(Math.log2(a.bpm / MIDDLE)) ? b : a));
  // shortcut: the first attack is the first beat – a pickup before the one is heard as a beat; let it be set when it matters
  const beats = [attacks[0]!];
  let period = 60 / pulse.bpm;
  for (let due = beats[0]! + period; due <= last + period / 2; due = beats.at(-1)! + period) {
    const hit = attacks.reduce((a, b) => (Math.abs(b - due) < Math.abs(a - due) ? b : a));
    const on = Math.abs(hit - due) < period / 5;
    if (on) {
      period = 0.7 * period + 0.3 * (hit - beats.at(-1)!);
    }
    beats.push(on ? hit : due);
  }
  return beats;
}

/** The tempo (quarter notes a minute) of `beats` beats of a `unit` (4: quarter, 8: eighth) lasting `seconds`. */
export const bpmOf = (seconds: number, beats: number, unit: number): number => Math.round(((60 * beats * 4) / unit / seconds) * 10) / 10;
