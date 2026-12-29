import { describe, expect, it } from 'vitest';
import { judgeRun, type MatchOptions, type Played } from '@/plugins/builtin/play-along/engine/match';
import { summarize } from '@/plugins/builtin/play-along/engine/score';
import { laneOf, targetsOf, type Target } from '@/plugins/builtin/play-along/engine/targets';
import { placeOnStrings } from '@/theory/placeOnStrings';
import { stringNotes } from '@/plugins/builtin/play-along/stringNotes';
import { timelineOf } from '@/project/timeline';
import { scoreIndexes } from '@/plugins/builtin/play-along/backing';
import { checkedPractice, DEFAULT_PRACTICE, practiseBars } from '@/plugins/builtin/play-along/practice';
import { meanOffset, timingBins } from '@/plugins/builtin/play-along/engine/timing';
import { arrange } from '@/plugins/builtin/play-along/engine/arrangement';
import { backingClock, createRun, pageClock, waitingClock } from '@/plugins/builtin/play-along/session';
import { createProject, createTrack } from '@/project/schema';
import { GM_DRUMS, PPQ, type Project } from '@/project/types';

/** A project at 120 BPM (a quarter = 500 ms) with one instrument track of these notes (tick, pitch). */
function withNotes(notes: [tick: number, pitch: number][], drums = false): Project {
  const project = createProject('Test');
  const track = createTrack('instrument', 'Keys');
  if (track.kind === 'instrument') {
    track.instrument = drums ? { instrumentId: GM_DRUMS } : { gmProgram: 0 };
    track.clips = [
      {
        id: 'c',
        startTick: 0,
        lengthTicks: PPQ * 16,
        notes: notes.map(([tick, pitch]) => ({ tick, pitch, durationTicks: PPQ, velocity: 90 })),
      },
    ];
  }
  project.tracks = [track];
  return project;
}
const note = (time: number, pitch: number): Played => ({ kind: 'note', time, pitch });
const results = (targets: Target[], played: Played[], options: MatchOptions = { difficulty: 'medium' }) =>
  judgeRun(targets, played, options).outcomes.map((o) => (o.result === 'hit' ? `hit${o.offset}` : o.result));

describe('play-along engine', () => {
  it('turns ticks into song time through the tempo map, and finds the bar', () => {
    const project = createProject('T');
    project.tempoMap = [
      { tick: 0, bpm: 120 },
      { tick: PPQ * 4, bpm: 60 },
    ];
    project.meterMap = [
      { bar: 0, numerator: 4, denominator: 4 },
      { bar: 2, numerator: 3, denominator: 4 },
    ];
    const timeline = timelineOf(project);
    expect(timeline.ms(PPQ)).toBe(500);
    expect(timeline.ms(PPQ * 5)).toBe(3000);
    expect(timeline.bar(PPQ * 7)).toBe(1);
    expect(timeline.bar(PPQ * 8)).toBe(2);
    expect(timeline.bar(PPQ * 11)).toBe(3);
    expect([0, 1, 2, 3].map(timeline.barStart)).toEqual([0, PPQ * 4, PPQ * 8, PPQ * 11]);
  });

  it('makes targets: single notes, chords from notes that start together, drums by the GM map', () => {
    const keys = withNotes([
      [0, 60],
      [PPQ, 64],
      [PPQ, 67],
      [PPQ, 60],
    ]);
    expect(laneOf(keys.tracks[0]!)).toBe('piano');
    const targets = targetsOf(keys, keys.tracks[0]!.id);
    expect(targets).toMatchObject([
      { id: 0, kind: 'note', pitch: 60, time: 0, duration: 500, bar: 0 },
      { id: 1, kind: 'chord', pitches: [60, 64, 67], time: 500 },
    ]);
    const drums = withNotes(
      [
        [0, 36],
        [0, 42],
        [PPQ, 38],
        [PPQ, 81],
      ],
      true,
    );
    expect(targetsOf(drums, drums.tracks[0]!.id).map((t) => (t.kind === 'hit' ? `${t.time}:${t.drum}` : ''))).toEqual([
      '0:kick',
      '0:hihat',
      '500:snare',
    ]);
  });

  it('a track with words – or a voice sound – is sung: the voice lane', () => {
    const song = withNotes([[0, 69]]);
    const track = song.tracks[0]!;
    expect(laneOf(track)).toBe('piano');
    expect(laneOf({ ...track, lyrics: [{ tick: 0, text: 'La', line: true }] } as typeof track)).toBe('voice');
    expect(laneOf({ ...track, instrument: { gmProgram: 53 } } as typeof track)).toBe('voice');
  });

  it('reads tab tracks: tuning, capo and fret; ties and dead notes are not played again', () => {
    const project = createProject('Tab');
    const tab = createTrack('tab', 'Guitar');
    if (tab.kind === 'tab') {
      tab.capo = 2;
      tab.measures = [
        {
          beats: [
            { duration: 4, dots: 0, rest: false, notes: [{ string: 0, fret: 3 }] },
            { duration: 4, dots: 1, rest: false, notes: [{ string: 0, fret: 3, techniques: [{ type: 'tie' }] }] },
            { duration: 8, dots: 0, rest: false, notes: [{ string: 5, fret: 0 }] },
          ],
        },
      ];
    }
    project.tracks = [tab];
    expect(targetsOf(project, tab.id).map((t) => (t.kind === 'note' ? `${t.time}:${t.pitch}` : ''))).toEqual(['0:45', '1250:66']);
    // where the tab plays them, for the note highway (the fret as written, above the capo)
    expect(targetsOf(project, tab.id).map((t) => t.frets)).toEqual([[{ string: 0, fret: 3 }], [{ string: 5, fret: 0 }]]);
  });

  it('places notes without a tab on strings as a beginner plays them: low frets, one note per string', () => {
    const guitar = [40, 45, 50, 55, 59, 64];
    expect(placeOnStrings([52], guitar)).toEqual([{ string: 2, fret: 2 }]);
    expect(placeOnStrings([69], guitar)).toEqual([{ string: 5, fret: 5 }]);
    // open E minor, highest first onto the highest string
    expect(placeOnStrings([40, 47, 52, 55, 59, 64], guitar)).toEqual(
      [5, 4, 3, 2, 1, 0].map((string) => ({ string, fret: [0, 2, 2, 0, 0, 0][string] })),
    );
    // two notes the same string would take: the lower moves down a string; below the lowest string nothing
    expect(placeOnStrings([64, 65], guitar)).toEqual([
      { string: 5, fret: 1 },
      { string: 4, fret: 5 },
    ]);
    expect(placeOnStrings([30], guitar)).toEqual([]);
  });

  it('puts every note on its string for the highway and the tab: as written, else placed; strings it lacks dropped', () => {
    const bass = [28, 33, 38, 43];
    const at = { time: 0, duration: 500, bar: 0 };
    const notes = stringNotes(
      [
        { ...at, id: 0, kind: 'note', pitch: 45, frets: [{ string: 1, fret: 12 }] },
        { ...at, id: 1, kind: 'chord', pitches: [28, 35] },
        { ...at, id: 2, kind: 'note', pitch: 64, frets: [{ string: 5, fret: 0 }] },
      ],
      bass,
    );
    expect(notes.map((n) => `${n.target}:${n.string}/${n.fret}`)).toEqual(['0:1/12', '1:1/2', '1:0/0']);
  });

  it('judges hits with their offset, wrong notes, misses and extras in the hit window', () => {
    const project = withNotes([
      [0, 60],
      [PPQ, 62],
      [PPQ * 2, 64],
      [PPQ * 3, 65],
    ]);
    const targets = targetsOf(project, project.tracks[0]!.id);
    const played = [note(30, 60), note(480, 61), note(1100, 64), note(1300, 70)];
    expect(results(targets, played)).toEqual(['hit30', 'wrong', 'hit100', 'missed']);
    // the note at 1300 ms is near no target (window ±120 ms): an extra
    expect(judgeRun(targets, played, { difficulty: 'medium' }).extras).toBe(1);
    // a wrong try can still be put right inside the window
    expect(results(targets.slice(0, 1), [note(-40, 61), note(20, 60)])).toEqual(['hit20']);
    // the easy window is wider, the hard one narrower
    expect(results(targets.slice(2, 3), [note(1150, 64)], { difficulty: 'hard' })).toEqual(['missed']);
    expect(results(targets.slice(2, 3), [note(1150, 64)], { difficulty: 'easy' })).toEqual(['hit150']);
  });

  it('keeps the windows in played time at a slower tempo, and can ignore the octave', () => {
    const project = withNotes([[0, 60]]);
    const own = targetsOf(project, project.tracks[0]!.id);
    // at half tempo song time runs half as fast: 120 ms played = 60 ms of song
    expect(judgeRun(own, [note(80, 60)], { difficulty: 'medium', rate: 0.5 }).outcomes[0]!.result).toBe('missed');
    expect(judgeRun(own, [note(50, 60)], { difficulty: 'medium', rate: 0.5 }).outcomes[0]!.result).toBe('hit');
    expect(judgeRun(own, [note(0, 72)], { difficulty: 'easy', anyOctave: true }).outcomes[0]!.result).toBe('hit');
  });

  it('takes a chord played as a chord, or most of its notes one by one, and drums by drum', () => {
    const keys = withNotes([
      [0, 60],
      [0, 64],
      [0, 67],
      [PPQ * 2, 57],
      [PPQ * 2, 60],
      [PPQ * 2, 64],
    ]);
    const targets = targetsOf(keys, keys.tracks[0]!.id);
    expect(results(targets, [{ kind: 'chord', time: 10, pitchClasses: [0, 4, 7] }, note(990, 57), note(1010, 64), note(1020, 72)])).toEqual(
      ['hit10', 'hit20'],
    );
    expect(results(targets.slice(0, 1), [{ kind: 'chord', time: 0, pitchClasses: [0, 3, 7] }])).toEqual(['wrong']);
    const drums = withNotes([[0, 38]], true);
    expect(results(targetsOf(drums, drums.tracks[0]!.id), [{ kind: 'hit', time: 5, drum: 'snare' }])).toEqual(['hit5']);
  });

  it('sums a run up: points with streaks, stars per section, the worst bars, the timing', () => {
    const project = withNotes(Array.from({ length: 24 }, (_, i) => [i * PPQ, 60] as [number, number]));
    project.sections = [
      { id: 'verse', name: 'Verse', startTick: 0, endTick: PPQ * 12 },
      { id: 'chorus', name: 'Chorus', startTick: PPQ * 12, endTick: PPQ * 24 },
    ];
    const targets = targetsOf(project, project.tracks[0]!.id);
    // the verse all perfect; in the chorus (bars 3–5) the last two of bar 5 missed
    const played = targets.slice(0, 22).map((t) => note(t.time + (t.id < 12 ? 0 : 60), 60));
    const { outcomes } = judgeRun(targets, played, { difficulty: 'medium' });
    const summary = summarize(targets, outcomes);
    expect(summary).toMatchObject({ hits: 22, perfect: 12, missed: 2, wrong: 0, longestStreak: 22 });
    expect(summary.accuracy).toBeCloseTo(22 / 24);
    // 10 × 100, then ×2: 2 × 200 + 8 × 100 (good) + ×3: 2 × 150
    expect(summary.points).toBe(1000 + 400 + 800 + 300);
    expect(summary.sections).toEqual([
      { section: 'verse', accuracy: 1, stars: 3 },
      { section: 'chorus', accuracy: 10 / 12, stars: 2 },
    ]);
    expect(summary.worstBars).toEqual([{ bar: 5, mistakes: 2 }]);
    expect(summary.offsets.slice(10, 14)).toEqual([0, 0, 60, 60]);
  });
});

describe('play-along session', () => {
  it('runs song time on the page clock at a rate, and stands still while paused', () => {
    const clock = pageClock(-2000, 0.5);
    expect(clock.songTime(1000)).toBe(-2000);
    clock.start(1000);
    expect(clock.songTime(3000)).toBe(-1000);
    clock.pause(5000);
    expect(clock.running()).toBe(false);
    expect(clock.songTime(9000)).toBe(0);
    clock.start(9000);
    expect(clock.songTime(9100)).toBe(50);
  });

  it('judges input on the page clock through the song clock, ends what has passed and knows when the run is over', () => {
    const project = withNotes([
      [0, 60],
      [PPQ, 62],
    ]);
    const targets = targetsOf(project, project.tracks[0]!.id);
    const clock = pageClock(-2000);
    const run = createRun(targets, { difficulty: 'medium' }, clock);
    clock.start(10_000);
    // song time 0 is page time 12 000; played 40 ms late
    run.input(note(12_040, 60));
    expect(run.outcomes.get(0)).toMatchObject({ result: 'hit', offset: 40 });
    expect(run.tick(12_700)).toBe(false);
    expect(run.outcomes.get(1)).toMatchObject({ result: 'missed' });
    // the last note ends at 1000 ms, its window 120 ms later
    expect(run.tick(13_100)).toBe(false);
    expect(run.tick(13_200)).toBe(true);
    expect(run.summary()).toMatchObject({ hits: 1, missed: 1 });
  });

  it('finishes a loop pass early: what is still open counts as missed', () => {
    const project = withNotes([
      [0, 60],
      [PPQ * 2, 62],
    ]);
    const run = createRun(targetsOf(project, project.tracks[0]!.id), { difficulty: 'medium' }, pageClock(0));
    run.input(note(0, 60));
    expect(run.finish()).toMatchObject({ hits: 1, missed: 1 });
  });

  it('waits for each note in the wait mode: the song stands at it until it is played, then goes on from there', () => {
    const project = withNotes([
      [0, 60],
      [PPQ, 62],
    ]);
    const targets = targetsOf(project, project.tracks[0]!.id);
    // the clock asks the run, made right after it
    const clock = waitingClock(-1000, 0.5, () => run.waitingFor());
    const run = createRun(targets, { difficulty: 'hard', rate: 0.5 }, clock);
    clock.start(0);
    expect(clock.songTime(1000)).toBe(-500);
    // held at the first note however long it takes; nothing is missed
    expect(run.tick(9000)).toBe(false);
    expect(clock.songTime(9000)).toBe(0);
    // reported late (a microphone): played after it began to wait, so right at the note
    expect(clock.songTime(2500)).toBe(0);
    expect(clock.songTime(1000)).toBe(-500);
    run.input(note(9500, 62));
    expect(run.outcomes.size).toBe(0);
    run.input(note(9600, 60));
    expect(run.outcomes.get(0)).toMatchObject({ result: 'hit', offset: 0, perfect: true });
    // on from 0, not from where the page clock got to; held again at the next note (500 ms of song time later)
    expect(clock.songTime(10_100)).toBe(250);
    expect(clock.songTime(20_000)).toBe(500);
    run.input(note(20_100, 62));
    expect(clock.songTime(22_100)).toBe(1500);
    expect(run.summary()).toMatchObject({ hits: 2, missed: 0, wrong: 0 });
  });

  it('follows the backing: a lead-in held at 0 until it reports, then its reports, smoothed against jitter', () => {
    const clock = backingClock(1500);
    clock.start(1000);
    expect(clock.songTime(2000)).toBe(-500);
    expect(clock.due(2400)).toBe(false);
    expect(clock.due(2500)).toBe(true);
    // the backing is slow to start: the clock waits at 0
    expect(clock.songTime(2700)).toBe(0);
    clock.sync(0, 2800);
    expect(clock.songTime(3000)).toBe(200);
    // a report 20 ms off is jitter and ignored; 100 ms off moves the clock
    clock.sync(180, 3000);
    expect(clock.songTime(3000)).toBe(200);
    clock.sync(300, 3000);
    expect(clock.songTime(3100)).toBe(400);
  });

  it('runs slower at a lower speed: the lead-in and the time between reports stretch', () => {
    const clock = backingClock(1500, 0.5);
    clock.start(0);
    expect(clock.due(2900)).toBe(false);
    expect(clock.due(3000)).toBe(true);
    clock.sync(0, 3000);
    expect(clock.songTime(4000)).toBe(500);
  });

  it('starts a loop at its first bar: the lead-in counts to there, held there until the backing reports', () => {
    const clock = backingClock(1500, 1, 4000);
    clock.start(0);
    expect(clock.songTime(500)).toBe(3000);
    expect(clock.due(1500)).toBe(true);
    expect(clock.songTime(1700)).toBe(4000);
    // a report from before the loop (alphaTab's first, from the song's start) is ignored
    clock.sync(0, 1600);
    expect(clock.songTime(1700)).toBe(4000);
    clock.sync(4000, 1700);
    expect(clock.songTime(1800)).toBe(4100);
  });

  it('starts the backing a count-in earlier: the notes keep falling while it counts', () => {
    const clock = backingClock(2000, 1, 0, 2000);
    clock.start(0);
    expect(clock.due(0)).toBe(true);
    // alphaTab says "0" once as it starts counting in: too early, ignored
    clock.sync(0, 10);
    expect(clock.songTime(1000)).toBe(-1000);
    clock.sync(0, 2010);
    expect(clock.songTime(2110)).toBe(100);
  });

  it('keeps a stored loop a range of bars', () => {
    expect(checkedPractice({ loop: { on: true, from: 3, to: 1 } }).loop).toEqual({ on: true, from: 3, to: 3 });
    expect(checkedPractice({ loop: { on: 'yes' as unknown as boolean, from: -1, to: 2.5 } }).loop).toEqual({ on: false, from: 0, to: 0 });
  });

  it('keeps a stored speed in its range and steps', () => {
    expect(checkedPractice(undefined)).toMatchObject({ speed: 1, countIn: false, metronome: false, wait: false });
    expect(checkedPractice({ speed: 0.62 }).speed).toBe(0.6);
    expect(checkedPractice({ speed: 0.1 }).speed).toBe(0.25);
    expect(checkedPractice({ speed: 1.5 }).speed).toBe(1);
    expect(checkedPractice({ speed: 'fast' as unknown as number }).speed).toBe(1);
  });

  it('finds each track in the score alphaTab plays', () => {
    const project = withNotes([[0, 60]]);
    const tab = createTrack('tab', 'Guitar');
    project.tracks = [tab, ...project.tracks];
    const [guitar, keys] = project.tracks.map((t) => t.id);
    expect([...scoreIndexes(project, false)]).toEqual([
      [guitar, 0],
      [keys, 1],
    ]);
    // a score made from the project (MIDI) has only the instrument tracks
    expect([...scoreIndexes(project, true)]).toEqual([[keys, 0]]);
  });
});

describe('play-along feedback after a run', () => {
  it('sorts the hits into 20 ms bins from 200 ms early to 200 ms late; further out counts at the edges', () => {
    // each bin is its middle ±10 ms
    const bins = timingBins([-200, -195, -12, 0, 9, 11, 45, 260]);
    expect(bins).toHaveLength(21);
    expect(bins[0]).toEqual({ at: -200, count: 2 });
    expect(bins.find((b) => b.at === -20)?.count).toBe(1);
    expect(bins.find((b) => b.at === 0)).toEqual({ at: 0, count: 2 });
    expect(bins.find((b) => b.at === 20)?.count).toBe(1);
    expect(bins.find((b) => b.at === 40)?.count).toBe(1);
    expect(bins.at(-1)).toEqual({ at: 200, count: 1 });
    expect(meanOffset([-30, 10, 50])).toBe(10);
    expect(meanOffset([])).toBe(0);
  });

  it('"practise these bars": loops the worst bar and the next, 25 % slower, never below 25 %', () => {
    const practice = { ...DEFAULT_PRACTICE, metronome: true };
    expect(practiseBars(practice, 4, 12)).toEqual({ ...practice, speed: 0.75, loop: { on: true, from: 4, to: 5 } });
    expect(practiseBars({ ...practice, speed: 0.4 }, 11, 12)).toMatchObject({ speed: 0.25, loop: { from: 11, to: 11 } });
  });
});

describe('play-along arrangements', () => {
  // two bars of a strummed guitar part: E major (with its fifth B), then A with a high A on top, then a single note
  const part: Target[] = [
    { id: 0, time: 0, duration: 500, bar: 0, kind: 'chord', pitches: [40, 47, 52, 56, 59, 64], frets: [{ string: 0, fret: 0 }] },
    { id: 1, time: 500, duration: 500, bar: 0, kind: 'chord', pitches: [45, 52, 57, 61, 69] },
    { id: 2, time: 1000, duration: 500, bar: 1, kind: 'note', pitch: 52 },
    { id: 3, time: 1500, duration: 500, bar: 1, kind: 'hit', drum: 'kick' },
  ];
  const sound = (targets: Target[]) => targets.map((t) => (t.kind === 'note' ? t.pitch : t.kind === 'chord' ? t.pitches : t.drum));

  it('level 1: one note a bar, the lowest of its first target', () => {
    expect(sound(arrange(part, 1))).toEqual([40, 52, 'kick']);
  });

  it('level 2: every target as its highest note – the melody', () => {
    expect(sound(arrange(part, 2))).toEqual([64, 69, 52, 'kick']);
  });

  it('level 3: power chords – the root and its fifth where the chord has it', () => {
    expect(sound(arrange(part, 3))).toEqual([[40, 47], [45, 52], 52, 'kick']);
  });

  it('level 4: chords of at most three notes; level 5: the part as written', () => {
    expect(sound(arrange(part, 4))).toEqual([[40, 47, 52], [45, 52, 57], 52, 'kick']);
    expect(arrange(part, 5)).toEqual(part);
  });

  it('numbers the targets again and drops the written frets of changed chords', () => {
    const easy = arrange(part, 1);
    expect(easy.map((t) => t.id)).toEqual([0, 1, 2]);
    expect(easy[0]).not.toHaveProperty('frets');
    expect(easy.map((t) => t.time)).toEqual([0, 1000, 1500]);
  });
});
