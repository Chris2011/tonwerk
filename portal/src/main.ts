import { createApp } from 'vue';
import { createI18n } from 'vue-i18n';
import PortalApp from './PortalApp.vue';
import de from './i18n/de.json';
import en from './i18n/en.json';
import { createPortalRouter } from './router';
import './style.css';

// the browser's language at first; PortalApp keeps the visitor's own choice
createApp(PortalApp)
  .use(createI18n({ legacy: false, locale: navigator.language.slice(0, 2), fallbackLocale: 'en', messages: { en, de } }))
  .use(createPortalRouter())
  .mount('#portal');
