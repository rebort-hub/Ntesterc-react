import type { BackendMenu } from './menu';

export interface LoginParams {
  username: string;
  password: string;
  captcha_key?: string;
  captcha?: string;
  login_type?: string;
}

export interface TokenPayload {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface CaptchaPayload {
  enable: boolean;
  key: string;
  img_base: string;
}

export interface AuthUser {
  id: number | string;
  username: string;
  name?: string;
  nickname?: string;
  avatar?: string;
  email?: string;
  mobile?: string;
  gender?: string;
  status?: string;
  is_superuser?: boolean;
  roles?: { id: number; name: string }[];
  positions?: { id: number; name: string }[];
  dept?: { id: number; name: string };
  menus?: BackendMenu[];
}
