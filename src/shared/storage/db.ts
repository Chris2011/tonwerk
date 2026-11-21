import { Dexie, type Table } from 'dexie';

/**
 * The one IndexedDB database of Tonwerk. It only declares the tables; each feature owns the code that
 * reads and writes its table (settings/settingsRepo, project/projectRepo, plugin-host/pluginStorage).
 */
export interface SettingRow {
  key: string;
  value: unknown;
}

export interface ProjectRow {
  id: string;
  title: string;
  updatedAt: string;
  /** Project JSON; validated by the project feature when it is loaded. */
  data: unknown;
}

export interface PluginDataRow {
  pluginId: string;
  key: string;
  value: unknown;
}

export class TonwerkDb extends Dexie {
  declare settings: Table<SettingRow, string>;
  declare projects: Table<ProjectRow, string>;
  declare pluginData: Table<PluginDataRow, [string, string]>;

  constructor(name = 'tonwerk') {
    super(name);
    this.version(1).stores({
      settings: 'key',
      projects: 'id, updatedAt, title',
      pluginData: '[pluginId+key], pluginId',
    });
  }
}
