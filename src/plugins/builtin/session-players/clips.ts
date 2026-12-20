import { songParts, type ClipToLay, type PluginContext } from '@/plugin-api';
import type { How } from './band';

/** What the clips of the band say they were made by – until their notes are changed by hand. */
export const BY = 'session-players';

/** How a clip was played, if the band made it. */
export const howOf = (clip: Pick<ClipToLay, 'made'>): How | undefined =>
  clip.made?.by === BY ? (clip.made.how as unknown as How) : undefined;

/** The parts of the open song. */
export const partsNow = (ctx: PluginContext) => songParts(ctx.project.get(), (id) => ctx.services.get('audio').store.info(id));
