import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';

/**
 * Chord sheets: a song with a chord track (ChordPro, text tab) opens from the library as a sheet – the lyrics with
 * their chords above, sections, tab blocks in a fixed-width font.
 */
export const chordSheetsPlugin: Plugin = {
  manifest: {
    id: 'chord-sheets',
    name: 'chord-sheets.name',
    description: 'chord-sheets.description',
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'riffwerk',
    dependsOn: ['library'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.services.get('library').registerOpener({
      id: 'chord-sheets',
      title: 'chord-sheets.open',
      kinds: ['chords'],
      open: (song) => ctx.ui.navigate(`/chord-sheets/${song.id}`),
    });
    ctx.ui.registerRoute({ path: '/chord-sheets/:id', component: () => import('./ChordSheetView.vue'), props: { ctx } });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🎼',
      color: '#d6409f',
      order: 40,
      title: 'chord-sheets.name',
      description: 'chord-sheets.tile',
      to: '/library',
    });
  },
};
