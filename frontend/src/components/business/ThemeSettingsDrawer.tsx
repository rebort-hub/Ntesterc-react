import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { IconCheck, IconDeviceDesktop, IconMoonFilled, IconPalette, IconPlus, IconRefresh, IconSunFilled, IconX } from '@tabler/icons-react';
import { Dialog as DrawerPrimitive } from 'radix-ui';
import { Button } from '@ntestercui/Button';
import Switch from '@ntestercui/Switch';
import Select from '@ntestercui/Select';
import { cn } from '@/lib/utils';
import { DEFAULT_THEME_SETTINGS, MENU_LAYOUT_OPTIONS, MENU_STYLE_OPTIONS, PAGE_TRANSITION_OPTIONS, PRIMARY_COLORS } from '@/constants/theme';
import { useThemeSettingsStore } from '@/store/themeSettings';
import { pickThemeSettings } from '@/utils/framework/layout';
import type { BoxStyle, ContainerWidth, MenuLayout, MenuStyle, PageTransition, ThemeMode, ThemeSettings } from '@/types/theme';

interface ThemeSettingsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function LayoutPreview({ layout }: { layout: MenuLayout }) {
  return (
    <div className="border-line flex h-10 w-full overflow-hidden rounded-md border bg-zinc-50 dark:bg-zinc-800/60">
      {layout === 'vertical' && (
        <>
          <div className="bg-primary/80 w-[28%] shrink-0" />
          <div className="flex flex-1 flex-col justify-center gap-1 p-1.5">
            <div className="bg-zinc-300 dark:bg-zinc-600 h-1 w-full rounded-full" />
            <div className="bg-zinc-200 dark:bg-zinc-700 h-1 w-2/3 rounded-full" />
          </div>
        </>
      )}
      {layout === 'horizontal' && (
        <div className="flex flex-1 flex-col">
          <div className="bg-primary/80 h-[38%] w-full shrink-0" />
          <div className="flex flex-1 items-center p-1.5">
            <div className="bg-zinc-300 dark:bg-zinc-600 h-1 w-full rounded-full" />
          </div>
        </div>
      )}
      {layout === 'mixed' && (
        <>
          <div className="bg-primary/60 w-[22%] shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="bg-primary/30 h-[30%] w-full shrink-0" />
            <div className="flex flex-1 items-center p-1.5">
              <div className="bg-zinc-300 dark:bg-zinc-600 h-1 w-full rounded-full" />
            </div>
          </div>
        </>
      )}
      {layout === 'dual' && (
        <>
          <div className="bg-primary/80 w-[18%] shrink-0" />
          <div className="bg-primary/40 w-[26%] shrink-0" />
          <div className="flex flex-1 items-center p-1.5">
            <div className="bg-zinc-300 dark:bg-zinc-600 h-1 w-full rounded-full" />
          </div>
        </>
      )}
    </div>
  );
}

function MenuStylePreview({ style }: { style: MenuStyle }) {
  const isDark = style === 'dark';

  const sidebarClass = cn('flex w-[38%] shrink-0 flex-col gap-1 p-1.5', {
    'bg-zinc-50 dark:bg-zinc-800/60': style === 'simple' || style === 'card' || style === 'outline',
    'state-tint-primary': style === 'immersive',
    'bg-zinc-100/80 dark:bg-zinc-700/50': style === 'glass',
    'bg-[#1a1b26]': isDark
  });

  const activeItemClass = cn('flex items-center gap-1 rounded-sm px-1 py-1', {
    'state-tint-primary': style === 'simple' || style === 'immersive',
    'bg-primary/15 shadow-sm': style === 'card',
    'border-primary/40 border': style === 'outline',
    'bg-white/10': isDark,
    'bg-white/40': style === 'glass'
  });

  const activeBarClass = cn('h-1 w-2 shrink-0 rounded-full', {
    'bg-primary': !isDark,
    'bg-white/80': isDark
  });

  const activeLineClass = cn('h-1 flex-1 rounded-full', {
    'bg-primary/50': !isDark,
    'bg-white/40': isDark
  });

  const inactiveBarClass = cn('h-1 w-2 shrink-0 rounded-full', {
    'bg-zinc-300 dark:bg-zinc-600': !isDark,
    'bg-white/25': isDark
  });

  const inactiveLineClass = cn('h-1 flex-1 rounded-full', {
    'bg-zinc-200 dark:bg-zinc-700': !isDark,
    'bg-white/15': isDark
  });

  const contentLineClass = cn('h-1 rounded-full', {
    'bg-zinc-300 dark:bg-zinc-600': !isDark,
    'bg-white/25': isDark
  });

  return (
    <div className="border-line flex h-10 w-full overflow-hidden rounded-md border bg-background">
      <div className={sidebarClass}>
        <div className={activeItemClass}>
          <div className={activeBarClass} />
          <div className={activeLineClass} />
        </div>
        <div className="flex items-center gap-1 px-1 py-0.5">
          <div className={inactiveBarClass} />
          <div className={inactiveLineClass} />
        </div>
      </div>
      <div className="flex flex-1 flex-col justify-center gap-1 p-1.5">
        <div className={cn(contentLineClass, 'w-full')} />
        <div className={cn(contentLineClass, 'w-2/3 opacity-70')} />
      </div>
    </div>
  );
}

function BoxStylePreview({ style }: { style: BoxStyle }) {
  return (
    <div className="border-line flex h-10 w-full overflow-hidden rounded-md border bg-zinc-50 p-1.5 dark:bg-zinc-800/60">
      <div
        className={cn('flex flex-1 flex-col justify-center gap-1 rounded-sm bg-background p-1.5', {
          'border-line border': style === 'border',
          'shadow-md': style === 'shadow'
        })}>
        <div className="bg-zinc-300 dark:bg-zinc-600 h-1 w-full rounded-full" />
        <div className="bg-zinc-200 dark:bg-zinc-700 h-1 w-2/3 rounded-full" />
      </div>
    </div>
  );
}

function ContainerWidthPreview({ width }: { width: ContainerWidth }) {
  return (
    <div className="border-line flex h-10 w-full items-center overflow-hidden rounded-md border bg-zinc-50 px-1.5 dark:bg-zinc-800/60">
      <div
        className={cn('flex h-[72%] flex-col justify-center gap-1 rounded-sm bg-primary/15 p-1', {
          'w-full': width === 'full',
          'mx-auto w-[58%]': width === 'fixed'
        })}>
        <div className="bg-primary/60 h-1 w-full rounded-full" />
        <div className="bg-primary/40 h-1 w-3/4 rounded-full" />
      </div>
    </div>
  );
}

function OptionCard({
  selected,
  onClick,
  children,
  className
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button type="button" data-selected={selected} className={cn('theme-option-card', className)} onClick={onClick}>
      {selected ? (
        <span className="theme-option-check">
          <IconCheck size={9} stroke={3} />
        </span>
      ) : null}
      <div className="w-full">{children}</div>
    </button>
  );
}

export default function ThemeSettingsDrawer({ open, onOpenChange }: ThemeSettingsDrawerProps) {
  const { t } = useTranslation();
  const settings = useThemeSettingsStore();
  const setSettings = useThemeSettingsStore((s) => s.setSettings);
  const snapshotRef = useRef<ThemeSettings | null>(null);

  useEffect(() => {
    if (open) {
      snapshotRef.current = pickThemeSettings(useThemeSettingsStore.getState());
    }
  }, [open]);

  const updateSetting = <K extends keyof ThemeSettings>(key: K, value: ThemeSettings[K]) => {
    setSettings({ [key]: value });
  };

  const handleCancel = () => {
    if (snapshotRef.current) {
      setSettings(snapshotRef.current);
    }
    onOpenChange(false);
  };

  const handleReset = () => {
    setSettings(DEFAULT_THEME_SETTINGS);
  };

  const themeModes: { id: ThemeMode; icon: React.ReactNode }[] = [
    { id: 'light', icon: <IconSunFilled size={18} className="text-amber-500" /> },
    { id: 'dark', icon: <IconMoonFilled size={16} className="text-indigo-400" /> },
    { id: 'system', icon: <IconDeviceDesktop size={16} className="text-zinc-500" /> }
  ];

  const isCustomColor = !PRIMARY_COLORS.some((c) => c.value.toLowerCase() === settings.primaryColor.toLowerCase());

  return (
    <DrawerPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DrawerPrimitive.Portal>
        <DrawerPrimitive.Overlay className="data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out fixed inset-0 z-(--popup) bg-black/20" />
        <DrawerPrimitive.Content className="border-line fixed top-0 right-0 z-(--popup) flex h-full w-80 max-w-full flex-col border-l bg-background shadow-xl data-[state=open]:animate-slide-in-from-right data-[state=closed]:animate-slide-out-to-right">
          <DrawerPrimitive.Title className="sr-only">{t('themeSettings.title')}</DrawerPrimitive.Title>

          <div className="border-line flex shrink-0 items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-1.5">
              <IconPalette size={17} className="text-primary" />
              <h2 className="text-sm font-semibold">{t('themeSettings.title')}</h2>
            </div>
            <Button asIcon colors="neutral" size="sm" variant="light" onClick={() => onOpenChange(false)}>
              <IconX size={16} />
            </Button>
          </div>

          <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto px-4 py-4">
            <section>
              <h3 className="settings-section-title">{t('themeSettings.themeStyle')}</h3>
              <div className="grid grid-cols-3 gap-2">
                {themeModes.map(({ id, icon }) => (
                  <OptionCard key={id} selected={settings.themeMode === id} onClick={() => updateSetting('themeMode', id)}>
                    <div className="flex h-7 items-center justify-center">{icon}</div>
                    <span className="text-[11px] leading-none">{t(`themeSettings.modes.${id}`)}</span>
                  </OptionCard>
                ))}
              </div>
            </section>

            <section>
              <h3 className="settings-section-title">{t('themeSettings.menuLayout')}</h3>
              <div className="grid grid-cols-2 gap-2">
                {MENU_LAYOUT_OPTIONS.map(({ id }) => (
                  <OptionCard key={id} selected={settings.menuLayout === id} onClick={() => updateSetting('menuLayout', id)}>
                    <LayoutPreview layout={id} />
                    <span className="text-[11px] leading-none">{t(`themeSettings.layouts.${id}`)}</span>
                  </OptionCard>
                ))}
              </div>
            </section>

            <section>
              <h3 className="settings-section-title">{t('themeSettings.menuStyle')}</h3>
              <div className="grid grid-cols-2 gap-2">
                {MENU_STYLE_OPTIONS.map(({ id }) => (
                  <OptionCard key={id} selected={settings.menuStyle === id} onClick={() => updateSetting('menuStyle', id)}>
                    <MenuStylePreview style={id} />
                    <span className="text-[11px] leading-none">{t(`themeSettings.menuStyles.${id}`)}</span>
                  </OptionCard>
                ))}
              </div>
            </section>

            <section>
              <h3 className="settings-section-title">{t('themeSettings.primaryColor')}</h3>
              <div className="flex flex-wrap items-center gap-2.5">
                {PRIMARY_COLORS.map((color) => (
                  <button
                    key={color.id}
                    type="button"
                    data-selected={settings.primaryColor.toLowerCase() === color.value.toLowerCase()}
                    className="theme-color-swatch"
                    style={{ backgroundColor: color.value }}
                    title={color.label}
                    onClick={() => updateSetting('primaryColor', color.value)}
                  />
                ))}
                <label
                  data-selected={isCustomColor}
                  className="theme-color-swatch theme-color-custom"
                  title={t('themeSettings.customColor')}
                  style={isCustomColor ? { backgroundColor: settings.primaryColor } : undefined}>
                  {!isCustomColor ? (
                    <span className="theme-color-custom-inner">
                      <IconPlus size={11} className="text-white" stroke={2.5} />
                    </span>
                  ) : null}
                  <input
                    type="color"
                    value={settings.primaryColor}
                    className="absolute inset-0 cursor-pointer opacity-0"
                    onChange={(e) => updateSetting('primaryColor', e.target.value)}
                  />
                </label>
              </div>
            </section>

            <section>
              <h3 className="settings-section-title">{t('themeSettings.boxStyle')}</h3>
              <div className="grid grid-cols-2 gap-2">
                {(['border', 'shadow'] as BoxStyle[]).map((style) => (
                  <OptionCard key={style} selected={settings.boxStyle === style} onClick={() => updateSetting('boxStyle', style)}>
                    <BoxStylePreview style={style} />
                    <span className="text-[11px] leading-none">{t(`themeSettings.boxStyles.${style}`)}</span>
                  </OptionCard>
                ))}
              </div>
            </section>

            <section>
              <h3 className="settings-section-title">{t('themeSettings.containerWidth')}</h3>
              <div className="grid grid-cols-2 gap-2">
                {(['full', 'fixed'] as ContainerWidth[]).map((width) => (
                  <OptionCard key={width} selected={settings.containerWidth === width} onClick={() => updateSetting('containerWidth', width)}>
                    <ContainerWidthPreview width={width} />
                    <span className="text-[11px] leading-none">{t(`themeSettings.containerWidths.${width}`)}</span>
                  </OptionCard>
                ))}
              </div>
              {settings.containerWidth === 'fixed' ? (
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    min={960}
                    max={1920}
                    step={10}
                    value={settings.fixedWidth}
                    className="border-line focus:border-primary h-8 w-full rounded-md border px-2.5 text-xs outline-none"
                    onChange={(e) => updateSetting('fixedWidth', Number(e.target.value))}
                  />
                  <span className="text-description shrink-0 text-xs">px</span>
                </div>
              ) : null}
            </section>

            <section>
              <h3 className="settings-section-title">{t('themeSettings.basicConfig')}</h3>
              <div className="divide-line divide-y">
                <div className="settings-row">
                  <span className="settings-row-label">{t('themeSettings.pageAnimation')}</span>
                  <Switch size="sm" checked={settings.pageAnimation} onCheckedChange={(v) => updateSetting('pageAnimation', v)} />
                </div>
                <div className="settings-row">
                  <span className="settings-row-label">{t('themeSettings.showBreadcrumb')}</span>
                  <Switch size="sm" checked={settings.showBreadcrumb} onCheckedChange={(v) => updateSetting('showBreadcrumb', v)} />
                </div>
                <div className="settings-row">
                  <span className="settings-row-label">{t('themeSettings.pageTransition')}</span>
                  <Select
                    size="sm"
                    className="h-8 w-24 text-xs"
                    value={settings.pageTransition}
                    items={PAGE_TRANSITION_OPTIONS.map((opt) => ({
                      id: opt.id,
                      label: t(`themeSettings.transitions.${opt.id}`),
                      value: opt.id
                    }))}
                    onValueChange={(v) => updateSetting('pageTransition', v as PageTransition)}
                  />
                </div>
                <div className="settings-row">
                  <span className="settings-row-label">{t('themeSettings.showProgressBar')}</span>
                  <Switch size="sm" checked={settings.showProgressBar} onCheckedChange={(v) => updateSetting('showProgressBar', v)} />
                </div>
                <div className="settings-row">
                  <span className="settings-row-label">{t('themeSettings.multiTabs')}</span>
                  <Switch size="sm" checked={settings.multiTabs} onCheckedChange={(v) => updateSetting('multiTabs', v)} />
                </div>
                <div className="settings-row">
                  <span className="settings-row-label">{t('themeSettings.watermarkVisible')}</span>
                  <Switch size="sm" checked={settings.watermarkVisible ?? true} onCheckedChange={(v) => updateSetting('watermarkVisible', v)} />
                </div>
              </div>
            </section>
          </div>

          <div className="border-line flex shrink-0 items-center justify-between gap-2 border-t px-4 py-3">
            <Button colors="neutral" size="sm" variant="light" className="h-8 gap-1 px-2 text-xs" onClick={handleReset}>
              <IconRefresh size={14} />
              {t('themeSettings.resetDefault')}
            </Button>
            <Button colors="neutral" size="sm" variant="bordered" className="h-8 px-3 text-xs" onClick={handleCancel}>
              {t('actions.cancel')}
            </Button>
          </div>
        </DrawerPrimitive.Content>
      </DrawerPrimitive.Portal>
    </DrawerPrimitive.Root>
  );
}
