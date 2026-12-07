import { API_VERSION, type Plugin } from '@/plugin-api';
import { createSheetViews, MAX_CAPO, type ViewChange } from './chordView';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';

/**
 * Chord sheets: a song with a chord track (ChordPro, text tab) opens from the library as a sheet – the lyrics with
 * their chords above, sections, tab blocks in a fixed-width font. Transpose, capo and simplify are kept per song and
 * changed through the command `chord-sheets.setView`.
 */
export const chordSheetsPlugin: Plugin = {
  manifest: {
    id: 'chord-sheets',
    name: 'chord-sheets.name',
    description: 'chord-sheets.description',
    icon,
    version: '1.1.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'riffwerk',
    dependsOn: ['library'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    for (const term of ['transpose', 'triad']) {
      ctx.glossary.registerTerm({ id: term, title: `chord-sheets.terms.${term}.title`, text: `chord-sheets.terms.${term}.text` });
    }
    const views = createSheetViews(ctx.storage);
    ctx.commands.register<{ song: string; change: ViewChange }, unknown>({
      id: 'chord-sheets.setView',
      title: 'chord-sheets.setView',
      palette: false,
      description:
        'Changes how a chord sheet is shown, kept for the song: transpose (semitones, -11 to 11), capo (fret), spelling of black keys (sharp, flat or auto = as written), simplify (chords as plain triads), speed (autoscroll, percent), note (own words on the song).',
      params: {
        type: 'object',
        properties: {
          song: { type: 'string', description: 'Song id in the library' },
          change: {
            type: 'object',
            properties: {
              transpose: { type: 'integer', minimum: -11, maximum: 11 },
              capo: { type: 'integer', minimum: 0, maximum: MAX_CAPO },
              spelling: { type: 'string', enum: ['sharp', 'flat', 'auto'] },
              simplify: { type: 'boolean' },
              speed: { type: 'integer', minimum: 50, maximum: 200, description: 'Autoscroll speed in percent of the estimate' },
              note: { type: 'string', description: 'Own note on the song, shown above the sheet (at most 1000 characters; "" removes it)' },
            },
          },
        },
        required: ['song', 'change'],
      },
      run: ({ song, change }) => views.set(song, change),
    });
    ctx.services.get('library').registerOpener({
      id: 'chord-sheets',
      title: 'chord-sheets.open',
      kinds: ['chords'],
      open: (song) => ctx.ui.navigate(`/chord-sheets/${song.id}`),
    });
    ctx.ui.registerRoute({ path: '/chord-sheets/:id', component: () => import('./ChordSheetView.vue'), props: { ctx, views } });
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

/** A package's plugin is its default export. */
export default chordSheetsPlugin;
