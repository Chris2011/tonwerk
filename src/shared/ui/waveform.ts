/**
 * Waveforms from peaks: for every `framesPerPeak` frames of a recording its lowest and highest sample as 16-bit numbers
 * (low, high, low, high …), the way the audio store keeps them.
 */
/** The waveform of a part of a recording as an SVG path: `columns` wide, from −1 (loudest down) to 1. */
export function wavePath(peaks: Int16Array, offset: number, length: number, columns: number, framesPerPeak = 256): string {
  const top: string[] = [];
  const bottom: string[] = [];
  for (let x = 0; x < columns; x++) {
    const from = Math.floor((offset + (x / columns) * length) / framesPerPeak);
    const to = Math.max(from + 1, Math.ceil((offset + ((x + 1) / columns) * length) / framesPerPeak));
    let low = 0;
    let high = 0;
    for (let i = from; i < to && i * 2 + 1 < peaks.length; i++) {
      low = Math.min(low, peaks[i * 2]!);
      high = Math.max(high, peaks[i * 2 + 1]!);
    }
    // a thin line in silence
    top.push(`${x} ${(-Math.max(0.01, high / 32767)).toFixed(3)}`);
    bottom.push(`${x} ${Math.max(0.01, -low / 32767).toFixed(3)}`);
  }
  return `M${top.join('L')}L${bottom.reverse().join('L')}Z`;
}
