import { shallowReactive } from 'vue';
import { contribute, type UiContribution } from '@/shared/contributions';
import type { Disposable } from '@/shared/events';

/** Small control in the header from a plugin, shown from desktop width (`lg`) up; keep it compact. */
export type HeaderItem = UiContribution;

export const headerItems = shallowReactive<HeaderItem[]>([]);

export const registerHeaderItem = (item: HeaderItem): Disposable => contribute(headerItems, item);
