import type { RouteObject } from 'react-router-dom';

export type CustomRoute = RouteObject & {
  children?: CustomRoute[];
  redirect?: string;
  meta?: {
    name?: string;
    /** 后端菜单原始标题，优先于 i18n */
    label?: string;
    icon?: React.ReactNode;
    visible?: boolean;
    defaultOpen?: boolean; // for collapse menu
  };
};
