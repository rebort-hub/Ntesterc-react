import { useEffect } from 'react';
import { useMediaQuery } from 'usehooks-ts';
import { useThemeSettingsStore } from '@/store/themeSettings';
import { getSidebarWidth } from '@/utils/framework/layout';
import type { ThemeMode } from '@/types/theme';

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return null;
  return {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  };
}

function darkenHex(hex: string, amount = 0.12): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const r = Math.round(rgb.r * (1 - amount));
  const g = Math.round(rgb.g * (1 - amount));
  const b = Math.round(rgb.b * (1 - amount));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function applyThemeSettings(settings: {
  themeMode: ThemeMode;
  menuLayout: string;
  menuStyle: string;
  primaryColor: string;
  boxStyle: string;
  containerWidth: string;
  fixedWidth: number;
  pageAnimation: boolean;
  pageTransition: string;
  showProgressBar: boolean;
  multiTabs: boolean;
}, resolvedMode: 'light' | 'dark') {
  const root = document.documentElement;

  root.setAttribute('data-theme', resolvedMode);
  root.setAttribute('data-menu-layout', settings.menuLayout);
  root.setAttribute('data-menu-style', settings.menuStyle);
  root.setAttribute('data-box-style', settings.boxStyle);
  root.setAttribute('data-container-width', settings.containerWidth);
  root.setAttribute('data-page-transition', settings.pageTransition);
  root.setAttribute('data-page-animation', settings.pageAnimation ? 'true' : 'false');
  root.setAttribute('data-show-progress', settings.showProgressBar ? 'true' : 'false');
  root.setAttribute('data-multi-tabs', settings.multiTabs ? 'true' : 'false');

  root.style.setProperty('--color-primary', settings.primaryColor);
  root.style.setProperty('--color-primary-active', darkenHex(settings.primaryColor));
  root.style.setProperty('--layout-container-width', `${settings.fixedWidth}px`);
  root.style.setProperty('--sidebar-width', `${getSidebarWidth(settings.menuLayout as Parameters<typeof getSidebarWidth>[0])}px`);
}

export function useThemeSettings() {
  const settings = useThemeSettingsStore();
  const { themeMode, menuLayout, menuStyle, primaryColor, boxStyle, containerWidth, fixedWidth, pageAnimation, pageTransition, showProgressBar, multiTabs } =
    settings;
  const prefersDarkMode = useMediaQuery('(prefers-color-scheme: dark)');
  const resolvedMode: 'light' | 'dark' = themeMode === 'system' ? (prefersDarkMode ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    applyThemeSettings(settings, resolvedMode);
  }, [themeMode, menuLayout, menuStyle, primaryColor, boxStyle, containerWidth, fixedWidth, pageAnimation, pageTransition, showProgressBar, multiTabs, resolvedMode]);

  const setThemeMode = (mode: ThemeMode) => settings.setSettings({ themeMode: mode });

  return {
    ...settings,
    resolvedMode,
    setThemeMode
  };
}
