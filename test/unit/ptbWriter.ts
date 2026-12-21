/**
 * A small writer of Power Tab 1.7 files (`.ptb`) for test files only – made after the format as written up from Power
 * Tab Editor 2.0's reader (facts, no code). TuxGuitar, which reads `.ptb`, checks what it writes.
 */
export interface PtbNote {
  /** 0 = the highest string. */
  string: number;
  fret: number;
  flags?: number;
  complex?: number[];
}
export interface PtbPosition {
  /** 1 whole … 64. */
  duration: number;
  flags?: number;
  /** Notes played, over (a triplet: 3 over 2). */
  tuplet?: [number, number];
  notes: PtbNote[];
}
export interface PtbBar {
  /** Key: 0 none, 1–7 sharps, 8–14 flats. */
  key?: number;
  meter?: [number, number];
  chord?: number;
  positions: PtbPosition[];
}
export interface PtbSong {
  title: string;
  artist: string;
  program: number;
  /** MIDI notes, highest string first. */
  tuning: number[];
  capo: number;
  tempo: number;
  /** Bars of each system. */
  systems: PtbBar[][];
}

class Out {
  readonly bytes: number[] = [];
  private counter = 1;
  private readonly classes = new Map<string, number>();
  u8(v: number) {
    this.bytes.push(v & 0xff);
  }
  u16(v: number) {
    this.u8(v);
    this.u8(v >> 8);
  }
  u32(v: number) {
    this.u16(v & 0xffff);
    this.u16(v >>> 16);
  }
  str(s: string) {
    this.u8(s.length);
    for (const c of s) {
      this.u8(c.charCodeAt(0));
    }
  }
  /** A collection: its count, and each element with its class tag. */
  list<T>(name: string, items: T[], body: (item: T) => void) {
    this.u16(items.length);
    for (const item of items) {
      const known = this.classes.get(name);
      if (known === undefined) {
        this.u16(0xffff);
        this.u16(1);
        this.u16(name.length);
        for (const c of name) {
          this.u8(c.charCodeAt(0));
        }
        this.classes.set(name, this.counter++);
      } else {
        this.u16(0x8000 | known);
      }
      this.counter++;
      body(item);
    }
  }
  font() {
    this.str('Arial');
    this.u32(10);
    this.u32(400);
    this.u8(0);
    this.u8(0);
    this.u8(0);
    this.u32(0);
  }
}

const timeData = ([beats, amount]: [number, number]) => (((beats - 1) << 27) | (Math.log2(amount) << 24) | (3 << 15) | 0x100000) >>> 0;

export function writePtb(song: PtbSong): Uint8Array {
  const out = new Out();
  out.bytes.push(0x70, 0x74, 0x61, 0x62);
  out.u16(4);
  out.u8(0); // song
  out.u8(1); // guitar
  out.str(song.title);
  out.str(song.artist);
  out.u8(3); // not released
  out.u8(1); // traditional
  for (let i = 0; i < 7; i++) {
    out.str('');
  }

  const barline = (position: number, data: number, bar: PtbBar | undefined, meter: [number, number]) => {
    out.u8(position);
    out.u8(data);
    out.u8((bar?.key ?? 0) | 0x10);
    out.u32(timeData(meter));
    out.u8(meter[0]);
    out.u8(0);
    out.str('');
  };

  // the guitar score
  out.list('CGuitar', [0], () => {
    out.u8(0);
    out.str('Guitar');
    out.u8(song.program);
    for (const v of [104, 64, 0, 0, 0, 0]) {
      out.u8(v);
    }
    out.u8(song.capo);
    out.str('Standard');
    out.u8(0);
    out.u8(song.tuning.length);
    song.tuning.forEach((n) => out.u8(n));
  });
  out.list('CChordDiagram', [], () => {});
  out.list('CFloatingText', [], () => {});
  out.list('CGuitarIn', [0], () => {
    out.u16(0);
    out.u8(0);
    out.u8(0);
    out.u16(0x0100);
  });
  out.list('CTempoMarker', [0], () => {
    out.u16(0);
    out.u8(0);
    out.u32((song.tempo | (2 << 23) | (1 << 27)) >>> 0);
    out.str('');
  });
  out.list('CDynamic', [], () => {});
  out.list('CSectionSymbol', [], () => {});
  let meter: [number, number] = [4, 4];
  out.list('CSection', song.systems, (bars) => {
    // every bar: its positions in slots, and a barline after it
    const layout: { slot: number; pos: PtbPosition }[] = [];
    const lines: { slot: number; bar: PtbBar }[] = [];
    let slot = 0;
    bars.forEach((bar, i) => {
      if (i > 0) {
        lines.push({ slot: slot++, bar });
      }
      bar.positions.forEach((pos) => layout.push({ slot: slot++, pos }));
    });
    for (const v of [0, 0, 800, 200]) {
      out.u32(v);
    }
    out.u8(0); // end bar: single
    for (const v of [20, 0, 0, 0]) {
      out.u8(v);
    }
    meter = bars[0]?.meter ?? meter;
    barline(0, 0, bars[0], meter);
    out.list('CDirection', [], () => {});
    const chords = bars.flatMap((bar, i) =>
      bar.chord === undefined ? [] : [{ slot: i === 0 ? 0 : lines[i - 1]!.slot + 1, key: bar.chord }],
    );
    out.list('CChordText', chords, ({ slot: at, key }) => {
      out.u8(at);
      // root and bass the same note, both spelled the usual way
      out.u16((key << 8) | 0x1000 | key | 0x10);
      out.u8(0);
      out.u16(0);
      out.u8(0xff);
    });
    out.list('CRhythmSlash', [], () => {});
    out.list('CStaff', [0], () => {
      out.u8(song.tuning.length);
      for (const v of [9, 9, 0, 0]) {
        out.u8(v);
      }
      out.list('CPosition', layout, ({ slot: at, pos }) => {
        out.u8(at);
        out.u16(pos.tuplet ? ((pos.tuplet[0] - 1) << 3) | (pos.tuplet[1] - 1) : 0);
        out.u32(((pos.duration << 24) | (pos.flags ?? 0)) >>> 0);
        out.u8(0); // complex symbols
        out.list('CLineData', pos.notes, (note) => {
          out.u8((note.string << 5) | note.fret);
          out.u16(note.flags ?? 0);
          out.u8(note.complex?.length ?? 0);
          note.complex?.forEach((c) => out.u32(c));
        });
      });
      out.list('CPosition', [], () => {});
    });
    out.list('CMusicBar', lines, ({ slot: at, bar }) => {
      meter = bar.meter ?? meter;
      barline(at, 0, bar, meter);
    });
  });
  // the bass score: empty
  for (let i = 0; i < 8; i++) {
    out.u16(0);
  }
  out.font();
  out.font();
  out.font();
  out.u32(0);
  out.u32(0);
  out.u32(0);
  return Uint8Array.from(out.bytes);
}
