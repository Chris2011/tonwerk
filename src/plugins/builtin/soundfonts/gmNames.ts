/** The sounds of General MIDI, by program (0 … 127), a family a line. */
export const GM_NAMES: readonly string[] = [
  'Piano 1|Piano 2|Piano 3|Honky-tonk|E.Piano 1|E.Piano 2|Harpsichord|Clavinet',
  'Celesta|Glockenspiel|Music box|Vibraphone|Marimba|Xylophone|Tubular bells|Dulcimer',
  'Drawbar organ|Percussive organ|Rock organ|Church organ|Reed organ|Accordion|Harmonica|Bandoneon',
  'Nylon guitar|Steel guitar|Jazz guitar|Clean guitar|Muted guitar|Overdriven guitar|Distorted guitar|Guitar harmonics',
  'Acoustic bass|Fingered bass|Picked bass|Fretless bass|Slap bass 1|Slap bass 2|Synth bass 1|Synth bass 2',
  'Violin|Viola|Cello|Double bass|Tremolo strings|Pizzicato strings|Harp|Timpani',
  'Strings|Slow strings|Synth strings 1|Synth strings 2|Choir (aahs)|Choir (oohs)|Synth voice|Orchestra hit',
  'Trumpet|Trombone|Tuba|Muted trumpet|French horns|Brass|Synth brass 1|Synth brass 2',
  'Soprano sax|Alto sax|Tenor sax|Baritone sax|Oboe|English horn|Bassoon|Clarinet',
  'Piccolo|Flute|Recorder|Pan flute|Bottle|Shakuhachi|Whistle|Ocarina',
  'Square lead|Saw lead|Calliope lead|Chiff lead|Charang lead|Voice lead|Fifths lead|Bass and lead',
  'New age pad|Warm pad|Polysynth pad|Choir pad|Bowed pad|Metallic pad|Halo pad|Sweep pad',
  'Rain|Soundtrack|Crystal|Atmosphere|Brightness|Goblins|Echoes|Sci-fi',
  'Sitar|Banjo|Shamisen|Koto|Kalimba|Bagpipe|Fiddle|Shanai',
  'Tinkle bell|Agogo|Steel drums|Woodblock|Taiko|Melodic tom|Synth drum|Reverse cymbal',
  'Fret noise|Breath noise|Seashore|Birds|Telephone|Helicopter|Applause|Gunshot',
].flatMap((family) => family.split('|'));
