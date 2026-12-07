import { useFetch } from '@vueuse/core';

/** The catalog `scripts/plugin-catalog.mjs` writes (plugins/index.json). */
export const LANGUAGES = ['en', 'de'] as const;
export type Language = (typeof LANGUAGES)[number];
export type Texts = Record<Language, string>;

export interface CatalogPlugin {
  id: string;
  /** A package of this repository, or a plugin of someone else (plugins/community.json). */
  source: 'tonwerk' | 'community';
  /** The released version; unknown for community plugins. */
  version: string | null;
  /** The folder to install from – relative to the catalog, or absolute (community plugins). */
  url: string;
  author?: string;
  homepage?: string;
  package: string;
  name: Texts;
  description: Texts;
  permissions: string[];
  dependsOn: string[];
  /** Folder in the repository (packages of this repository). */
  folder?: string;
  readme?: boolean;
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

/** The app's address (repository variable APP_URL, at build time); without it the portal only copies addresses. */
export const APP_URL = ((import.meta.env.VITE_APP_URL as string | undefined) ?? '').replace(/\/$/, '');

/** The address to install a plugin from: its folder, absolute. */
export const installAddress = (plugin: CatalogPlugin) => new URL(plugin.url, location.href).href;

/** Opens the app's plugins page with the plugin to install – the app asks before it installs anything. */
export const installLink = (plugin: CatalogPlugin) => `${APP_URL}/plugins?install=${encodeURIComponent(installAddress(plugin))}`;

/** A file of the plugin's folder on GitHub (README.md, CHANGELOG.md); undefined without a repository. */
export const sourceUrl = (catalog: Catalog, plugin: CatalogPlugin, file: string) =>
  catalog.repository && plugin.folder ? `https://github.com/${catalog.repository}/blob/main/${plugin.folder}/${file}` : undefined;
