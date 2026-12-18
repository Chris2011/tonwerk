import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { SAMPLERS } from './sampler';
import { createSoundsService } from './soundsService';

/**
 * Real instrument sounds for every plugin (service `sounds`): recordings of piano, guitar, ukulele, bass and banjo
 * played at any pitch – and the same as instruments for the tracks of the studio. For everyone, in no package. The lessons fall back to a plain tone and the tuner to its
 * computed pluck when it is switched off.
 */
export const soundsPlugin: Plugin = {
  manifest: {
    id: 'sounds',
    name: 'sounds.name',
    description: 'sounds.description',
    icon,
    version: '1.1.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.services.provide('sounds', createSoundsService(ctx.services.get('audio').engine));
    const instruments = ctx.services.get('instruments');
    SAMPLERS.forEach((type) => instruments.register(type));
  },
};
