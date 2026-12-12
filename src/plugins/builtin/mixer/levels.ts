/** The meter shows from here (dB) to full scale and a little over. */
export const FLOOR_DB = -60;
const TOP_DB = 6;
/** How long the highest level stays shown (ms), and how fast it falls after (dB a second). */
const HOLD_MS = 1500;
const FALL_DB_S = 20;

export const dbOf = (peak: number): number => (peak > 0 ? 20 * Math.log10(peak) : -Infinity);

/** Where a level is on the meter, 0 (floor) … 1 (top). */
export const meterAt = (db: number): number => Math.min(1, Math.max(0, (db - FLOOR_DB) / (TOP_DB - FLOOR_DB)));

/** The highest level of a channel, held for a moment, then falling slowly – easy to read, unlike the flicker. */
export function holdPeak(held: { db: number; at: number } | undefined, db: number, now: number): { db: number; at: number } {
  if (!held || db >= held.db) {
    return { db, at: now };
  }
  const late = now - held.at - HOLD_MS;
  return late <= 0 ? held : { db: Math.max(db, held.db - (late / 1000) * FALL_DB_S), at: held.at };
}

/** A fader's place (dB, its lowest is "off") ↔ the level set. */
export const FADER = { min: FLOOR_DB, max: TOP_DB } as const;
export const faderDb = (place: number): number => (place <= FADER.min ? -96 : place);
export const faderPlace = (db: number): number => Math.max(FADER.min, Math.min(FADER.max, db));
export const dbText = (db: number): string => (db <= FADER.min ? '−∞' : `${db > 0 ? '+' : ''}${db.toFixed(1)}`);
