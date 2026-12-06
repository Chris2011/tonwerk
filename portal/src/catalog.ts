import { useFetch } from '@vueuse/core';

/** The catalog `scripts/plugin-catalog.mjs` writes (plugins/index.json). */
export const LANGUAGES = ['en', 'de'] as const;
export type Language = (typeof LANGUAGES)[number];
export type Texts = Record<Language, string>;

export interface CatalogPlugin {
  id: string;
  version: string;
  package: string;
  name: Texts;
  description: Texts;
  permissions: string[];
  dependsOn: string[];
  /** Folder in the repository. */
  folder: string;
  readme: boolean;
  /** Path on the site, or null. */
  screenshot: string | null;
  /** Path of its icon (SVG) on the site. */
  icon: string;
}

export interface CatalogPackage {
  id: string;
  name: Texts;
  text: Texts;
}

export interface Catalog {
  /** App version the catalog was built from. */
  app: string;
  /** owner/name on GitHub; empty in a local build. */
  repository: string;
  packages: CatalogPackage[];
  plugins: CatalogPlugin[];
}

export const useCatalog = () => useFetch('plugins/index.json').json<Catalog>();

/** A file of the plugin's folder on GitHub (README.md, CHANGELOG.md); undefined without a repository. */
export const sourceUrl = (catalog: Catalog, plugin: CatalogPlugin, file: string) =>
  catalog.repository ? `https://github.com/${catalog.repository}/blob/main/${plugin.folder}/${file}` : undefined;
