import { expect, it } from 'vitest';
import { routesOf } from '@/plugins/builtin/routing/routes';

it('lists each track with its buses and the effects other tracks drive, the buses last', () => {
  const tracks = [
    { id: 'bus', name: 'Reverb', kind: 'bus', sends: [], inserts: [] },
    { id: 'voice', name: 'Voice', kind: 'audio', sends: [{ target: 'bus' }], inserts: [] },
    { id: 'music', name: 'Music', kind: 'audio', sends: [], inserts: [{ effect: 'fx.duck', key: 'voice' }, { effect: 'fx.eq' }] },
  ];
  const routes = routesOf(tracks, (id) => `name:${id}`);
  expect(routes.map((r) => [r.name, r.bus, [...r.sends], r.keys])).toEqual([
    ['Voice', false, ['bus'], []],
    ['Music', false, [], [{ effect: 'name:fx.duck', by: 'Voice' }]],
    ['Reverb', true, [], []],
  ]);
});

it('shows a folder before the buses, as none to send to, and where the tracks in it play', () => {
  const tracks = [
    { id: 'bus', name: 'Reverb', kind: 'bus', sends: [], inserts: [] },
    { id: 'drums', name: 'Drums', kind: 'bus', folded: true, sends: [{ target: 'bus' }], inserts: [] },
    { id: 'kick', name: 'Kick', kind: 'audio', folder: 'drums', sends: [], inserts: [] },
  ];
  expect(routesOf(tracks, String).map((r) => [r.name, r.bus, r.folder])).toEqual([
    ['Kick', false, 'Drums'],
    ['Drums', false, undefined],
    ['Reverb', true, undefined],
  ]);
});
