import { API_VERSION, type PackageId, type Plugin } from '@/plugin-api';
import en from './i18n/en.json';

/**
 * Placeholders for feature plugins that are planned but not built yet (see MASTERPLAN.md).
 * Each one is a real plugin with the id the finished plugin will have, so it shows on the plugins
 * page and can be switched off. When a feature ships, delete its entry here and add its folder.
 */
interface PlannedFeature {
  id: string;
  icon: string;
  color: string;
  phase: string;
  order: number;
  package?: PackageId;
}

const PLANNED: PlannedFeature[] = [
  { id: 'tuner', icon: '🎚️', color: '#30a46c', phase: '1', order: 10, package: 'riffwerk' },
  { id: 'learn-path', icon: '🎓', color: '#0090ff', phase: '2', order: 20 },
  { id: 'tab-player', icon: '📖', color: '#f5a524', phase: '3', order: 30, package: 'riffwerk' },
  { id: 'chord-sheets', icon: '🎼', color: '#d6409f', phase: '4', order: 40, package: 'riffwerk' },
  { id: 'play-along', icon: '🎮', color: '#e5484d', phase: '5', order: 50 },
  { id: 'studio', icon: '🎛️', color: '#8e4ec6', phase: '6', order: 60, package: 'studiowerk' },
];

function plannedPlugin(feature: PlannedFeature): Plugin {
  const key = `planned.plugins.${feature.id}`;
  return {
    manifest: {
      id: feature.id,
      name: `${key}.name`,
      description: `${key}.text`,
      version: '0.0.0',
      apiVersion: API_VERSION,
      builtin: true,
      package: feature.package,
    },
    activate(ctx) {
      ctx.i18n.registerMessages('en', en);
      ctx.ui.registerHomeTile({
        id: 'open',
        icon: feature.icon,
        color: feature.color,
        order: feature.order,
        title: `${key}.name`,
        description: `${key}.text`,
        comingSoon: { phase: feature.phase },
      });
    },
  };
}

export const plannedPlugins: Plugin[] = PLANNED.map(plannedPlugin);
