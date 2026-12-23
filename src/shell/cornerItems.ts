import { shallowReactive } from 'vue';
import { contribute, type UiContribution } from '@/shared/contributions';
import type { Disposable } from '@/shared/events';

/**
 * Something small from a plugin in the bottom-right corner of every page, e.g. the guide: in the dock on phones (64 × 64 px),
 * beside the page from `sm` up (80 px wide). The shell keeps this place free, so it never covers controls.
 */
export type CornerItem = UiContribution;

export const cornerItems = shallowReactive<CornerItem[]>([]);

export const registerCornerItem = (item: CornerItem): Disposable => contribute(cornerItems, item);
