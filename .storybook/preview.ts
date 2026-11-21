import { setup, type Preview } from '@storybook/vue3-vite';
import { createMemoryHistory, createRouter } from 'vue-router';
import '../src/app/styles.css';

// TwButton, TwMenuItem and TwDock render router links; any path resolves to an empty page.
setup((app) => {
  app.use(createRouter({ history: createMemoryHistory(), routes: [{ path: '/:path(.*)*', component: { render: () => null } }] }));
});

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Tonwerk theme',
      toolbar: { title: 'Theme', icon: 'mirror', items: ['tonwerk-light', 'tonwerk-dark'], dynamicTitle: true },
    },
  },
  initialGlobals: { theme: 'tonwerk-light' },
  decorators: [
    (story, context) => {
      document.documentElement.dataset.theme = context.globals.theme as string;
      return { components: { story }, template: '<div class="bg-base-100 p-4 text-base-content"><story /></div>' };
    },
  ],
  parameters: { layout: 'fullscreen', controls: { expanded: true } },
};

export default preview;
