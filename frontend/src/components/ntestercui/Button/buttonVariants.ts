export const colors = {
  primary: 'bg-primary not-disabled:active:bg-primary-active focus-visible:ring-primary/50',
  danger: 'bg-danger not-disabled:active:bg-danger-active focus-visible:ring-danger/50',
  secondary: 'bg-secondary not-disabled:active:bg-secondary-active focus-visible:ring-secondary/50',
  warning: 'bg-warning not-disabled:active:bg-warning-active focus-visible:ring-warning/50',
  neutral: `bg-neutral-200 not-disabled:active:bg-neutral-300 focus-visible:ring-neutral-300/40 
  dark:bg-neutral-700 dark:not-disabled:active:bg-[#343333] dark:focus-visible:ring-neutral-700/60`
};

interface ComputedVariants {
  colors: keyof typeof colors;
  variant: 'bordered' | 'light';
  className: string;
}

export const colorsBorderedVariants: ComputedVariants[] = [
  {
    colors: 'primary',
    variant: 'bordered',
    className:
      'state-tint-primary-bordered not-disabled:hover:border-primary not-disabled:hover:bg-primary not-disabled:hover:!text-white not-disabled:active:bg-primary-active'
  },
  {
    colors: 'secondary',
    variant: 'bordered',
    className:
      'state-tint-secondary-bordered not-disabled:hover:border-secondary not-disabled:hover:bg-secondary not-disabled:hover:!text-white not-disabled:active:bg-secondary-active'
  },
  {
    colors: 'warning',
    variant: 'bordered',
    className:
      'state-tint-warning-bordered not-disabled:hover:border-warning not-disabled:hover:bg-warning not-disabled:hover:!text-white not-disabled:active:bg-warning-active'
  },
  {
    colors: 'danger',
    variant: 'bordered',
    className:
      'state-tint-danger-bordered not-disabled:hover:border-danger not-disabled:hover:bg-danger not-disabled:hover:!text-white not-disabled:active:bg-danger-active'
  },
  {
    colors: 'neutral',
    variant: 'bordered',
    className:
      'state-tint-neutral-bordered not-disabled:hover:border-neutral-600 not-disabled:hover:bg-neutral-600 not-disabled:hover:!text-white dark:not-disabled:hover:border-neutral-500 dark:not-disabled:hover:bg-neutral-500'
  }
];

export const colorsLightVariants: ComputedVariants[] = [
  {
    colors: 'primary',
    variant: 'light',
    className: 'text-primary not-disabled:hover:bg-primary/15 not-disabled:active:bg-primary/25'
  },
  {
    colors: 'secondary',
    variant: 'light',
    className: 'text-secondary not-disabled:hover:bg-secondary/15 not-disabled:active:bg-secondary/25'
  },
  {
    colors: 'warning',
    variant: 'light',
    className: 'text-warning not-disabled:hover:bg-warning/15 not-disabled:active:bg-warning/25'
  },
  {
    colors: 'danger',
    variant: 'light',
    className: 'text-danger not-disabled:hover:bg-danger/10 not-disabled:active:bg-danger/20'
  },
  {
    colors: 'neutral',
    variant: 'light',
    className: 'text-foreground not-disabled:hover:bg-neutral-500/15 not-disabled:active:bg-neutral-400/30 not-disabled:dark:active:bg-neutral-700/20'
  }
];
