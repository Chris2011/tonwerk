import { computed } from 'vue';
import { useSettings } from '@/settings/settingsStore';

/** Main navigation, shared by the header (desktop) and the dock (phones). */
export interface NavItem {
  to: string;
  /** i18n key */
  label: string;
  icon: string;
  testId: string;
  /** Only in pro mode; simple mode reaches it another way. */
  pro?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'nav.home', icon: '⌂', testId: 'nav-home' },
  { to: '/plugins', label: 'nav.plugins', icon: '🧩', testId: 'nav-plugins', pro: true },
  { to: '/settings', label: 'nav.settings', icon: '⚙', testId: 'nav-settings' },
];

/** The items of the current mode. */
export function useNavItems() {
  const settings = useSettings();
  return computed(() => NAV_ITEMS.filter((item) => !item.pro || settings.mode === 'pro'));
}
