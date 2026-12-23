import type { Learner } from './learner';
import { registry } from './learnPathService';
import { instrumentOf } from './overview';
import { skillPathsOf } from './skillPaths';

/** A path as the learning page shows it: its units (or levels), each with its page. */
export interface PagePath {
  id: string;
  title: string;
  subtitle?: string;
  icon: string;
  units: { id: string; title: string; level?: number; to: string }[];
}

export const writtenPaths = (): PagePath[] =>
  registry.paths.map(({ id, title, subtitle, icon, units }) => ({
    id,
    title,
    subtitle,
    icon,
    units: units.map((u) => ({ id: u.id, title: u.title, to: `/learn-path/${id}/${u.id}` })),
  }));
export const skillPaths = (): PagePath[] =>
  registry.curricula.flatMap(skillPathsOf).map(({ id, title, subtitle, icon, units }) => ({
    id,
    title,
    subtitle,
    icon,
    units: units.map((u) => ({ id: u.id, title: u.title, level: u.level, to: `/learn-path/skills/${id}/${u.id}` })),
  }));

/**
 * The unit to play next: the next one of the path played last, then of the same instrument, then of any – written
 * paths before skill paths. `since`: when a unit was finished last; undefined for someone who begins.
 */
export function nextUnit(paths: readonly PagePath[], learner: Pick<Learner, 'isDone' | 'last'>) {
  const last = learner.last();
  const played = paths.filter((p) => p.id === last?.path);
  const instrument = last && instrumentOf(last.path);
  for (const path of [...played, ...paths.filter((p) => instrumentOf(p.id) === instrument), ...paths]) {
    const unit = path.units.find((u) => !learner.isDone(path.id, u.id));
    if (unit) {
      return { path, unit, since: last?.at };
    }
  }
  return undefined;
}
