/**
 * Modules to start with, from the collection of the Web Audio Modules project
 * (https://www.webaudiomodules.com/community). Only their addresses: the code stays there and belongs to its makers.
 */
export interface Known {
  /** Its text is `wam-host.known.<id>`. */
  id: string;
  name: string;
  vendor: string;
  url: string;
}

const COLLECTION = 'https://www.webaudiomodules.com/community/plugins/';
const of = (vendor: string, folder: string) => (id: string, name: string, path: string) => ({
  id,
  name,
  vendor,
  url: `${COLLECTION}${folder}/${path}/index.js`,
});
const party = of('Sequencer Party', 'burns-audio');
const wimmics = of('Wimmics', 'wimmics');

export const KNOWN: { group: 'instruments' | 'guitar' | 'space' | 'colour'; wams: Known[] }[] = [
  {
    group: 'instruments',
    wams: [party('synth101', 'Synth-101', 'synth101'), party('modal', 'Spectrum: Modal', 'modal')],
  },
  {
    group: 'guitar',
    wams: [
      wimmics('disto-machine', 'DistoMachine', 'disto_machine/src'),
      wimmics('vox', 'Vox Amp 30', 'GuitarAmpSim60s'),
      wimmics('big-muff', 'Big Muff', 'BigMuff'),
      wimmics('ts9', 'TS9 Overdrive', 'TS9_Overdrive'),
      wimmics('sweet-wah', 'SweetWah', 'sweetWah'),
    ],
  },
  {
    group: 'space',
    wams: [
      wimmics('ping-pong', 'PingPongDelay', 'pingpongdelay/dist'),
      wimmics('grey-hole', 'Grey Hole', 'greyhole'),
      wimmics('shimmer', 'OWLShimmer', 'OwlShimmer'),
    ],
  },
  {
    group: 'colour',
    wams: [
      wimmics('stone-phaser', 'StonePhaser', 'stonephaser'),
      wimmics('flanger', 'ThruZeroFlanger', 'ThruZeroFlanger'),
      wimmics('enhancer', 'Stereo Enhancer', 'StereoEnhancer'),
    ],
  },
];
