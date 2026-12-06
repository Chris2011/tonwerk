import * as vue from 'vue';
import * as vueI18n from 'vue-i18n';
import * as vueRouter from 'vue-router';
import * as pluginApi from '@/plugin-api';
import * as ui from '@/shared/ui';

/**
 * The modules a plugin package takes from the app instead of bringing its own (ADR-006): Vue's reactivity, the app's
 * translations and router only work with the app's own instances, and the plugin API and the UI library are the app.
 * A package's build keeps these imports as they are; `linkShared` points them here when it loads.
 */
export const SHARED_MODULES: Record<string, Record<string, unknown>> = {
  vue,
  'vue-i18n': vueI18n,
  'vue-router': vueRouter,
  '@/plugin-api': pluginApi,
  '@/shared/ui': ui,
};

/** Where the loaded packages find the shared modules. */
const GLOBAL = '__tonwerkModules';
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/**
 * A module that re-exports one shared module from the global register: its default and each of its names.
 * Built from the names the app's module really has, so a package may import whatever it exports.
 */
export function shimSource(specifier: string, exports: Record<string, unknown>): string {
  const names = Object.keys(exports).filter((name) => name !== 'default' && IDENTIFIER.test(name));
  const source = `globalThis[${JSON.stringify(GLOBAL)}][${JSON.stringify(specifier)}]`;
  return [`const m = ${source};`, 'export default m.default ?? m;', names.length ? `export const { ${names.join(', ')} } = m;` : ''].join(
    '\n',
  );
}

/**
 * Points a package's imports of the shared modules (`from "vue"`, `import "vue"`) at the given addresses – what an
 * import map would do, which a running page cannot add any more in every browser.
 */
export function linkShared(code: string, addresses: Record<string, string>): string {
  return Object.entries(addresses).reduce(
    (linked, [specifier, address]) =>
      linked.replace(
        new RegExp(`(\\bfrom\\s*|\\bimport\\s*)(["'])${escape(specifier)}\\2`, 'g'),
        (_match, keyword: string) => `${keyword}${JSON.stringify(address)}`,
      ),
    code,
  );
}

let addresses: Record<string, string> | undefined;

/** Puts the shared modules into the global register (once) and returns the addresses of their shims. */
export function sharedAddresses(): Record<string, string> {
  if (!addresses) {
    (globalThis as Record<string, unknown>)[GLOBAL] = SHARED_MODULES;
    addresses = Object.fromEntries(
      Object.entries(SHARED_MODULES).map(([specifier, exports]) => [
        specifier,
        URL.createObjectURL(new Blob([shimSource(specifier, exports)], { type: 'text/javascript' })),
      ]),
    );
  }
  return addresses;
}
