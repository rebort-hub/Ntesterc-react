import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { STORAGE_KEYS } from '@/constants/app';
import { clearAuth, setToken, setUserInfo as saveUserInfo } from '@/utils/core/auth';
import { resetLoginRedirectState } from '@/lib/auth-redirect';
import storage from '@/utils/core/storage';
import { resolveUserAvatar } from '@/utils/modules/system/userAvatar';
import { loginApi, logoutApi } from '@/api/system/auth';
import UserAPI from '@/api/system/user';
import { usePermissionStore } from '@/store/usePermissionStore';
import { useNoticeStore } from '@/store/useNoticeStore';

interface UserInfo {
  [key: string]: unknown
  avatar?: string
  name?: string
  username?: string
}

interface UserStore {
  userInfo: UserInfo | null;
  loading: boolean;
  setUserInfo: (userInfo: UserInfo | null) => void;
  login: (params: Record<string, unknown>) => Promise<UserInfo | undefined>;
  loginWithTokens: (accessToken: string, refreshToken: string) => Promise<UserInfo | undefined>;
  logout: () => Promise<void>;
  fetchUserInfo: () => Promise<UserInfo | undefined>;
}

async function finishLoginSession(
  setUserInfo: UserStore['setUserInfo'],
  setLoading: (loading: boolean) => void
): Promise<UserInfo | undefined> {
  try {
    const info = (await UserAPI.getCurrentUserInfo()) as { menus?: unknown[] } & UserInfo;
    const { menus, ...userInfo } = info || {};
    setUserInfo(userInfo);
    usePermissionStore.getState().applyUserMenus((menus as never[]) || []);
    useNoticeStore.getState().getNotice().catch(() => {});
    resetLoginRedirectState();
    setLoading(false);
    return userInfo;
  } catch (e) {
    setLoading(false);
    throw e;
  }
}

export const useUserStore = create<UserStore>()(
  persist(
    (set, get) => ({
      userInfo: null,
      loading: false,

      setUserInfo: (userInfo) => {
        const next = userInfo ? { ...userInfo, avatar: resolveUserAvatar(userInfo.avatar) } : userInfo;
        saveUserInfo(next);
        set({ userInfo: next });
      },

      login: async (params) => {
        set({ loading: true });
        try {
          await loginApi(params as never);
          return await finishLoginSession(get().setUserInfo, (loading) => set({ loading }));
        } catch (e) {
          set({ loading: false });
          throw e;
        }
      },

      loginWithTokens: async (accessToken, refreshToken) => {
        set({ loading: true });
        try {
          setToken(accessToken);
          storage.set(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
          return await finishLoginSession(get().setUserInfo, (loading) => set({ loading }));
        } catch (e) {
          clearAuth();
          set({ loading: false });
          throw e;
        }
      },

      logout: async () => {
        try {
          await logoutApi();
        } finally {
          clearAuth();
          usePermissionStore.getState().reset();
          useNoticeStore.getState().clearUserInfo();
          set({ userInfo: null });
        }
      },

      fetchUserInfo: async () => {
        const info = (await UserAPI.getCurrentUserInfo()) as { menus?: unknown[] } & UserInfo;
        const { menus, ...userInfo } = info || {};
        get().setUserInfo(userInfo);
        usePermissionStore.getState().applyUserMenus((menus as never[]) || []);
        useNoticeStore.getState().getNotice().catch(() => {});
        return userInfo;
      }
    }),
    {
      name: STORAGE_KEYS.USER_INFO,
      partialize: (state) => ({ userInfo: state.userInfo }),
      onRehydrateStorage: () => (state) => {
        if (!state?.userInfo) return;
        const avatar = resolveUserAvatar(state.userInfo.avatar);
        if (avatar !== state.userInfo.avatar) {
          useUserStore.setState({ userInfo: { ...state.userInfo, avatar } });
        }
      }
    }
  )
);

export default useUserStore;
