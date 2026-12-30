/** Written for Tonwerk, free to use (CC0). The first one is there when the page is opened for the first time. */
export const EXAMPLES = {
  beat: `tempo: 100
drums: kick hihat snare hihat
bass: c c g g`,
  dance: `tempo: 124
drums: kick kick kick kick
drums: [r open] [r open] [r open] [r open]
drums: r clap r clap
bass: [r a] [r a] [r c'] [r g] | [r f] [r f] [r g] [r g]
synth: "Am" | "F"`,
  ballad: `tempo: 76
piano: "C" | "G" | "Am" | "F"
strings: e' _ g' _ | d' _ _ b | c' _ e' _ | a _ c' _
bass: c | g, | a, | f,
drums: kick [r hihat] snare hihat`,
  tresillo: `tempo: 108
drums: kick(3,8)
drums: hihat*8 .volume 45
drums: r snare r [snare snare]
bass: <c f>(3,8)
piano: [r (e g)]*4 | [r (f a)]*4`,
  mirror: `tempo: 96
piano: c' e' g' e' a' g' e' d' .every 2 reverse
flute: <g' a' e' c''> _ r r .slow 2
bass: c g, .slow 2
drums: [kick hihat]*4 .every 4 fast 2`,
} as const;
export type ExampleId = keyof typeof EXAMPLES;
