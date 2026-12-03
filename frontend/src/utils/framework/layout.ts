import type { MenuLayout } from '@/types/theme';
import { useThemeSettingsStore } from '@/store/themeSettings';
import type { ThemeSettings } from '@/types/theme';

export const SIDEBAR_WIDTH: Record<MenuLayout, number> = {
  vertical: 260,
  horizontal: 0,
  mixed: 200,
  dual: 256
};

export const SIDEBAR_RAIL_WIDTH = 56;
export const SIDEBAR_PANEL_WIDTH = 200;

export function getSidebarWidth(layout: MenuLayout): number {
  return SIDEBAR_WIDTH[layout];
}

export function pickThemeSettings(state: ReturnType<typeof useThemeSettingsStore.getState>): ThemeSettings {
  const { setSettings: _s, resetSettings: _r, ...settings } = state;
  return settings;
}
