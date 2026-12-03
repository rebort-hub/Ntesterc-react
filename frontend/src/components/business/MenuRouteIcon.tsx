import SvgIcon from '@/components/core/base/SvgIcon';
import { cn } from '@/lib/utils';

interface MenuRouteIconProps {
  icon?: string;
  className?: string;
}

export default function MenuRouteIcon({ icon, className }: MenuRouteIconProps) {
  const trimmed = icon?.trim();
  if (!trimmed) return null;

  return <SvgIcon icon={trimmed} className={cn('text-current', className)} size={20} />;
}
