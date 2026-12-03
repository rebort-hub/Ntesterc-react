import { DropdownMenu } from 'radix-ui';
import { useTranslation } from 'react-i18next';
import { Button } from '../ntestercui/Button';
import { useThemeSettingsStore } from '@/store/themeSettings';
import { IconSunFilled, IconMoonFilled, IconDeviceDesktop } from '@tabler/icons-react';
import { ThemeMode } from '@/types/theme';

const themeMap = {
  light: <IconSunFilled size={20} />,
  dark: <IconMoonFilled size={18} />,
  system: <IconDeviceDesktop size={18} />
};

export default function ThemeSwitch() {
  const themeMode = useThemeSettingsStore((s) => s.themeMode);
  const setSettings = useThemeSettingsStore((s) => s.setSettings);
  const { t } = useTranslation();

  const handleThemeSwitch = (mode: ThemeMode) => {
    setSettings({ themeMode: mode });
  };

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <Button variant="light" colors="neutral" size="sm" asIcon>
          {themeMap[themeMode]}
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content sideOffset={10} align="end" className="dropdown-menu--content">
          <DropdownMenu.Item className="dropdown-menu--item" onSelect={() => handleThemeSwitch('light')}>
            {t('common.lightTheme')}
          </DropdownMenu.Item>
          <DropdownMenu.Item className="dropdown-menu--item" onSelect={() => handleThemeSwitch('dark')}>
            {t('common.darkTheme')}
          </DropdownMenu.Item>
          <DropdownMenu.Item className="dropdown-menu--item" onSelect={() => handleThemeSwitch('system')}>
            {t('common.systemTheme')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
