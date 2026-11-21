/** Main navigation, shared by the header (desktop) and the dock (phones). */
export interface NavItem {
  to: string;
  /** i18n key */
  label: string;
  icon: string;
  testId: string;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'nav.home', icon: '⌂', testId: 'nav-home' },
  { to: '/plugins', label: 'nav.plugins', icon: '🧩', testId: 'nav-plugins' },
  { to: '/settings', label: 'nav.settings', icon: '⚙', testId: 'nav-settings' },
];
