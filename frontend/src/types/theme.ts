export type ThemeMode = 'system' | 'light' | 'dark';

export type MenuLayout = 'vertical' | 'horizontal' | 'mixed' | 'dual';

export type MenuStyle = 'simple' | 'card' | 'outline' | 'immersive' | 'glass' | 'dark';

export type BoxStyle = 'border' | 'shadow';

export type ContainerWidth = 'full' | 'fixed';

export type PageTransition = 'fade' | 'slide' | 'none';

export interface ThemeSettings {
  themeMode: ThemeMode;
  menuLayout: MenuLayout;
  menuStyle: MenuStyle;
  primaryColor: string;
  boxStyle: BoxStyle;
  containerWidth: ContainerWidth;
  fixedWidth: number;
  showBreadcrumb: boolean;
  pageAnimation: boolean;
  pageTransition: PageTransition;
  showProgressBar: boolean;
  multiTabs: boolean;
  watermarkVisible: boolean;
}
