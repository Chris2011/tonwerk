import { songEnd, timelineOf, type PluginContext } from '@/plugin-api';
import { partsOf, type Part } from './song';

/** The parts of the open song, as far as its tracks and sections reach. */
export async function songParts(ctx: PluginContext): Promise<Part[]> {
  const project = ctx.project.get();
  const { store } = ctx.services.get('audio');
  return partsOf(project.sections, await songEnd(project, (id) => store.info(id)), timelineOf(project));
}
