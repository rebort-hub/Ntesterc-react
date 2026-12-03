import { STORAGE_KEYS } from '@/constants/app';
import storage from '@/lib/storage';

export const getToken = () => storage.get<string>(STORAGE_KEYS.TOKEN, '');

export const setToken = (token: string) => storage.set(STORAGE_KEYS.TOKEN, token);

export const getRefreshToken = () => storage.get<string>(STORAGE_KEYS.REFRESH_TOKEN, '');

export const setRefreshToken = (token: string) => storage.set(STORAGE_KEYS.REFRESH_TOKEN, token);

export const clearAuth = () => {
  storage.remove(STORAGE_KEYS.TOKEN);
  storage.remove(STORAGE_KEYS.REFRESH_TOKEN);
  storage.remove(STORAGE_KEYS.USER_INFO);
};

export const getUserInfo = <T,>() => storage.get<T | null>(STORAGE_KEYS.USER_INFO, null);

export const setUserInfo = (info: unknown) => storage.set(STORAGE_KEYS.USER_INFO, info);

export const isAuthenticated = () => Boolean(getToken());
