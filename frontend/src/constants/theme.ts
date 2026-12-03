import type { MenuLayout, MenuStyle, PageTransition, ThemeMode } from '@/types/theme';

export const PRIMARY_COLORS = [
  { id: 'blue', value: '#3b82f6', label: 'Blue' },
  { id: 'cyan', value: '#06b6d4', label: 'Cyan' },
  { id: 'green', value: '#22c55e', label: 'Green' },
  { id: 'purple', value: '#a855f7', label: 'Purple' },
  { id: 'orange', value: '#f97316', label: 'Orange' },
  { id: 'red', value: '#ef4444', label: 'Red' },
  { id: 'navy', value: '#1e40af', label: 'Navy' }
] as const;

export const DEFAULT_PRIMARY_COLOR = PRIMARY_COLORS[0].value;

export const DEFAULT_THEME_SETTINGS = {
  themeMode: 'light' as ThemeMode,
  menuLayout: 'vertical' as MenuLayout,
  menuStyle: 'simple' as MenuStyle,
  primaryColor: DEFAULT_PRIMARY_COLOR,
  boxStyle: 'border' as const,
  containerWidth: 'full' as const,
  fixedWidth: 1200,
  showBreadcrumb: true,
  pageAnimation: true,
  pageTransition: 'fade' as PageTransition,
  showProgressBar: true,
  multiTabs: false,
  watermarkVisible: true
};

export const MENU_LAYOUT_OPTIONS: { id: MenuLayout; icon: string }[] = [
  { id: 'vertical', icon: 'vertical' },
  { id: 'horizontal', icon: 'horizontal' },
  { id: 'mixed', icon: 'mixed' },
  { id: 'dual', icon: 'dual' }
];

export const MENU_STYLE_OPTIONS: { id: MenuStyle }[] = [
  { id: 'simple' },
  { id: 'card' },
  { id: 'outline' },
  { id: 'immersive' },
  { id: 'glass' },
  { id: 'dark' }
];

export const PAGE_TRANSITION_OPTIONS: { id: PageTransition }[] = [
  { id: 'fade' },
  { id: 'slide' },
  { id: 'none' }
];
