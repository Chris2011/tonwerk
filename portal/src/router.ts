import { createRouter, createWebHashHistory } from 'vue-router';

/** The portal's pages, in the address' hash: a static site has no server to answer other paths. */
export const createPortalRouter = () =>
  createRouter({
    history: createWebHashHistory(),
    routes: [
      { path: '/', component: () => import('./PluginList.vue') },
      { path: '/plugins/:id', component: () => import('./PluginPage.vue'), props: true },
      { path: '/:rest(.*)*', redirect: '/' },
    ],
    scrollBehavior: () => ({ top: 0 }),
  });
