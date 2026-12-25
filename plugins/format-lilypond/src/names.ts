/** General MIDI's instruments by LilyPond's names (`midiInstrument`), in program order. */
export const INSTRUMENTS = [
  'acoustic grand|bright acoustic|electric grand|honky-tonk|electric piano 1|electric piano 2|harpsichord|clav',
  'celesta|glockenspiel|music box|vibraphone|marimba|xylophone|tubular bells|dulcimer',
  'drawbar organ|percussive organ|rock organ|church organ|reed organ|accordion|harmonica|concertina',
  'acoustic guitar (nylon)|acoustic guitar (steel)|electric guitar (jazz)|electric guitar (clean)',
  'electric guitar (muted)|overdriven guitar|distorted guitar|guitar harmonics',
  'acoustic bass|electric bass (finger)|electric bass (pick)|fretless bass|slap bass 1|slap bass 2|synth bass 1|synth bass 2',
  'violin|viola|cello|contrabass|tremolo strings|pizzicato strings|orchestral harp|timpani',
  'string ensemble 1|string ensemble 2|synthstrings 1|synthstrings 2|choir aahs|voice oohs|synth voice|orchestra hit',
  'trumpet|trombone|tuba|muted trumpet|french horn|brass section|synthbrass 1|synthbrass 2',
  'soprano sax|alto sax|tenor sax|baritone sax|oboe|english horn|bassoon|clarinet',
  'piccolo|flute|recorder|pan flute|blown bottle|shakuhachi|whistle|ocarina',
  'lead 1 (square)|lead 2 (sawtooth)|lead 3 (calliope)|lead 4 (chiff)|lead 5 (charang)|lead 6 (voice)|lead 7 (fifths)|lead 8 (bass+lead)',
  'pad 1 (new age)|pad 2 (warm)|pad 3 (polysynth)|pad 4 (choir)|pad 5 (bowed)|pad 6 (metallic)|pad 7 (halo)|pad 8 (sweep)',
  'fx 1 (rain)|fx 2 (soundtrack)|fx 3 (crystal)|fx 4 (atmosphere)|fx 5 (brightness)|fx 6 (goblins)|fx 7 (echoes)|fx 8 (sci-fi)',
  'sitar|banjo|shamisen|koto|kalimba|bagpipe|fiddle|shanai',
  'tinkle bell|agogo|steel drums|woodblock|taiko drum|melodic tom|synth drum|reverse cymbal',
  'guitar fret noise|breath noise|seashore|bird tweet|telephone ring|helicopter|applause|gunshot',
]
  .join('|')
  .split('|');

/** General MIDI's drums by LilyPond's short names (`\drummode`); the first name of a number is the one written. */
const DRUM_LIST: [name: string, long: string, midi: number][] = [
  ['bda', 'acousticbassdrum', 35],
  ['bd', 'bassdrum', 36],
  ['ss', 'sidestick', 37],
  ['sn', 'snare', 38],
  ['sna', 'acousticsnare', 38],
  ['hc', 'handclap', 39],
  ['sne', 'electricsnare', 40],
  ['tomfl', 'lowfloortom', 41],
  ['hh', 'hihat', 42],
  ['hhc', 'closedhihat', 42],
  ['tomfh', 'highfloortom', 43],
  ['hhp', 'pedalhihat', 44],
  ['toml', 'lowtom', 45],
  ['hho', 'openhihat', 46],
  ['hhho', 'halfopenhihat', 46],
  ['tomml', 'lowmidtom', 47],
  ['tommh', 'himidtom', 48],
  ['cymc', 'crashcymbal', 49],
  ['cymca', 'crashcymbala', 49],
  ['tomh', 'hightom', 50],
  ['cymr', 'ridecymbal', 51],
  ['cymra', 'ridecymbala', 51],
  ['cymch', 'chinesecymbal', 52],
  ['rb', 'ridebell', 53],
  ['tamb', 'tambourine', 54],
  ['cyms', 'splashcymbal', 55],
  ['cb', 'cowbell', 56],
  ['cymcb', 'crashcymbalb', 57],
  ['vibs', 'vibraslap', 58],
  ['cymrb', 'ridecymbalb', 59],
  ['boh', 'hibongo', 60],
  ['bol', 'lobongo', 61],
  ['cghm', 'mutehiconga', 62],
  ['cgho', 'openhiconga', 63],
  ['cgl', 'lowconga', 64],
  ['timh', 'hightimbale', 65],
  ['timl', 'lowtimbale', 66],
  ['agh', 'hiagogo', 67],
  ['agl', 'loagogo', 68],
  ['cab', 'cabasa', 69],
  ['mar', 'maracas', 70],
  ['whs', 'shortwhistle', 71],
  ['whl', 'longwhistle', 72],
  ['guis', 'shortguiro', 73],
  ['guil', 'longguiro', 74],
  ['cl', 'claves', 75],
  ['wbh', 'hiwoodblock', 76],
  ['wbl', 'lowoodblock', 77],
  ['cuim', 'mutecuica', 78],
  ['cuio', 'opencuica', 79],
  ['trim', 'mutetriangle', 80],
  ['trio', 'opentriangle', 81],
];
export const DRUMS = new Map(DRUM_LIST.flatMap(([name, long, midi]) => [[name, midi] as const, [long, midi] as const]));
export const DRUM_NAMES = new Map([...DRUM_LIST].reverse().map(([name, , midi]) => [midi, name] as const));

/** Tunings LilyPond knows by name, lowest string first. */
export const TUNINGS: Record<string, number[]> = {
  'guitar-tuning': [40, 45, 50, 55, 59, 64],
  'guitar-drop-d-tuning': [38, 45, 50, 55, 59, 64],
  'guitar-drop-c-tuning': [36, 43, 48, 53, 57, 62],
  'guitar-seven-string-tuning': [35, 40, 45, 50, 55, 59, 64],
  'guitar-open-g-tuning': [38, 43, 50, 55, 59, 62],
  'guitar-open-d-tuning': [38, 45, 50, 54, 57, 62],
  'guitar-dadgad-tuning': [38, 45, 50, 55, 57, 62],
  'bass-tuning': [28, 33, 38, 43],
  'bass-four-string-tuning': [28, 33, 38, 43],
  'bass-drop-d-tuning': [26, 33, 38, 43],
  'bass-five-string-tuning': [23, 28, 33, 38, 43],
  'bass-six-string-tuning': [23, 28, 33, 38, 43, 48],
  'mandolin-tuning': [55, 62, 69, 76],
  'violin-tuning': [55, 62, 69, 76],
  'cello-tuning': [36, 43, 50, 57],
};

/** What follows the colon in `\chordmode`, and the chord symbol it makes. */
export const CHORDS: [symbol: string, lily: string][] = [
  ['', ''],
  ['m', 'm'],
  ['7', '7'],
  ['maj7', 'maj7'],
  ['maj7', 'maj'],
  ['m7', 'm7'],
  ['6', '6'],
  ['m6', 'm6'],
  ['9', '9'],
  ['maj9', 'maj9'],
  ['m9', 'm9'],
  ['11', '11'],
  ['13', '13'],
  ['m(maj7)', 'm7+'],
  ['7b5', '7.5-'],
  ['m7b5', 'm7.5-'],
  ['m7b5', 'm7.5-'],
  ['7#5', '7.5+'],
  ['7b9', '7.9-'],
  ['dim', 'dim'],
  ['dim7', 'dim7'],
  ['aug', 'aug'],
  ['+', 'aug'],
  ['\u00b0', 'dim'],
  ['\u00b07', 'dim7'],
  ['sus2', 'sus2'],
  ['sus4', 'sus4'],
  ['sus4', 'sus'],
  ['7sus4', '7sus4'],
  ['add9', '5.9'],
  ['5', '1.5'],
];

const STEPS: Record<string, number> = { c: 0, d: 1, e: 2, f: 3, g: 4, a: 5, b: 6 };
export const SEMITONES = [0, 2, 4, 5, 7, 9, 11];

/** `romance`: do re mi, however a sharp is called there. */
export type Language = 'nederlands' | 'english' | 'deutsch' | 'romance';
const ROMANCE = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];
/** A note name: its step (0 = C) and alteration, in the language of the file; nothing when it is none. */
export function noteName(word: string, language: Language): { step: number; alter: number } | undefined {
  if (language === 'english') {
    const m = /^([a-g])(ss|ff|x|s|f|-?sharpsharp|-?flatflat|-?sharp|-?flat|-natural)?$/.exec(word);
    const alter =
      { ss: 2, x: 2, ff: -2, s: 1, f: -1, sharpsharp: 2, flatflat: -2, sharp: 1, flat: -1 }[m?.[2]?.replace('-', '') ?? ''] ?? 0;
    return m ? { step: STEPS[m[1]!]!, alter } : undefined;
  }
  if (language === 'romance') {
    // a sharp is d (diesis), s (sostenido) or k (kruis), a flat b
    const m = /^(do|re|mi|fa|sol|la|si)(dd|ss|kk|x|bb|d|s|k|b)?$/.exec(word.replace(/^ut/, 'do').replace('é', 'e'));
    const sign = m?.[2] ?? '';
    return m ? { step: ROMANCE.indexOf(m[1]!), alter: (sign.startsWith('b') ? -1 : 1) * (sign === 'x' ? 2 : sign.length) } : undefined;
  }
  if (language === 'deutsch') {
    if (word === 'b') {
      return { step: 6, alter: -1 };
    }
    word = word.replace(/^h/, 'b');
  }
  // as and es are short for aes and ees
  const m = /^([a-g])((?:is|es)*)$/.exec(word.replace(/^([ae])s/, '$1es'));
  return m ? { step: STEPS[m[1]!]!, alter: (m[2]!.match(/is/g)?.length ?? 0) - (m[2]!.match(/es/g)?.length ?? 0) } : undefined;
}
