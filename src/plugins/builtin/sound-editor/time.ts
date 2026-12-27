/** Seconds as `1:02.5`, with this many decimals. */
export function formatTime(seconds: number, decimals = 1): string {
  // rounded first: 59.96 is 1:00.0, not 0:60.0
  const units = Math.round(Math.max(0, seconds) * 10 ** decimals);
  const minute = 60 * 10 ** decimals;
  const rest = ((units % minute) / 10 ** decimals).toFixed(decimals);
  return `${Math.floor(units / minute)}:${rest.padStart(decimals ? decimals + 3 : 2, '0')}`;
}

/** `1:02.5`, `62.5` or `62,5` in seconds; undefined for anything else. */
export function parseTime(text: string): number | undefined {
  const [, minutes, seconds] = /^\s*(?:(\d+):)?(\d+(?:[.,]\d*)?)\s*$/.exec(text) ?? [];
  return seconds === undefined ? undefined : Number(minutes ?? 0) * 60 + Number(seconds.replace(',', '.'));
}
