import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_THEME_SETTINGS } from '@/constants/theme';
import type { ThemeSettings } from '@/types/theme';

interface ThemeSettingsStore extends ThemeSettings {
  setSettings: (settings: Partial<ThemeSettings>) => void;
  resetSettings: () => void;
}

export const useThemeSettingsStore = create<ThemeSettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_THEME_SETTINGS,
      setSettings: (settings) => set((state) => ({ ...state, ...settings })),
      resetSettings: () => set({ ...DEFAULT_THEME_SETTINGS })
    }),
    {
      name: 'theme-settings'
    }
  )
);
