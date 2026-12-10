/** The notes of the band song: three a part, a quarter apart. */
export const BAND_NOTE = { Guitar: 45, Piano: 69, Drums: 36, Voice: 69 } as const;

const vlq = (n: number) => (n < 0x80 ? [n] : [(n >> 7) | 0x80, n & 0x7f]);

/**
 * A song of our own for four players, as a MIDI file (type 1, 120 BPM): guitar (A2), piano (A4), bass drum and voice
 * (A4), the same three quarters each.
 */
export function bandSong(): Buffer {
  const name = (text: string) => [0, 0xff, 0x03, text.length, ...Buffer.from(text)];
  const chunk = (...events: number[]) => {
    const body = [...events, 0, 0xff, 0x2f, 0];
    return [...Buffer.from('MTrk'), ...[24, 16, 8, 0].map((shift) => (body.length >>> shift) & 0xff), ...body];
  };
  const part = (title: keyof typeof BAND_NOTE, channel: number, program?: number) =>
    chunk(
      ...name(title),
      ...(program === undefined ? [] : [0, 0xc0 | channel, program]),
      ...[0, 1, 2].flatMap(() => [0, 0x90 | channel, BAND_NOTE[title], 100, ...vlq(480), 0x80 | channel, BAND_NOTE[title], 0]),
    );
  const tracks = [chunk(...name('Same Song')), part('Guitar', 0, 24), part('Piano', 1, 0), part('Drums', 9), part('Voice', 2, 53)];
  return Buffer.from([...Buffer.from('MThd'), 0, 0, 0, 6, 0, 1, 0, tracks.length, 480 >> 8, 480 & 0xff, ...tracks.flat()]);
}
