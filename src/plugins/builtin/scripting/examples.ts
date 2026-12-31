/** Scripts to begin with; the texts in them are English, as code is. */
export const EXAMPLES = {
  beat: `tw.tempo(100)
tw.pattern('drums: kick hihat snare hihat', { bars: 4 })
tw.play()
`,
  arpeggio: `// the notes of a chord, one after the other
const piano = tw.addTrack('Arpeggio', 'piano')
const chords = [['a', "c'", "e'"], ['f', 'a', "c'"], ['c', 'e', 'g'], ['g', 'b', "d'"]]

chords.forEach((chord, bar) => {
  for (let i = 0; i < 8; i++) {
    piano.add({ start: bar * 4 + i / 2, length: 0.5, note: chord[i % 3] })
  }
})
tw.play()
`,
  dice: `// a melody by chance: another one each time
const scale = ['c', 'd', 'e', 'g', 'a', "c'"]
const flute = tw.addTrack('By chance', 'flute')

for (let beat = 0; beat < 16; beat++) {
  const note = scale[Math.floor(Math.random() * scale.length)]
  if (Math.random() < 0.8) flute.add({ start: beat, length: 1, note })
}
tw.play()
`,
  human: `// every note of the song a little softer or louder, as if played by hand
for (const track of tw.tracks) {
  track.change((n) => ({ ...n, velocity: n.velocity + Math.random() * 20 - 10 }))
  tw.print(track.name, track.notes.length, 'notes')
}
`,
} as const;
export type ExampleId = keyof typeof EXAMPLES;
