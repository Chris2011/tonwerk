import '@/app/styles.css';
import App from '@/app/App.vue';
import { startApp } from '@/app/startApp';
import { builtinPlugins } from './plugins';

void startApp({
  root: App,
  plugins: builtinPlugins,
  routes: [
    { path: '/', name: 'home', component: () => import('@/home/HomeView.vue') },
    { path: '/plugins', name: 'plugins', component: () => import('@/plugin-host/PluginsView.vue') },
    { path: '/settings', name: 'settings', component: () => import('@/settings/SettingsView.vue') },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/shell/NotFoundView.vue') },
  ],
}).catch((error: unknown) => {
  console.error('[tonwerk] start failed', error);
  document.body.innerHTML = '<p style="font:16px system-ui;padding:2rem">Tonwerk could not start. Please reload the page.</p>';
});
