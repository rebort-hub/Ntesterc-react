import { Collapsible as CollapsiblePrimitive } from 'radix-ui';
import { cn } from '@/lib/utils';

interface CollapsibleProps extends React.ComponentPropsWithRef<typeof CollapsiblePrimitive.Root> {
  trigger: React.ReactNode;
  rootClassName?: string;
  contentClassName?: string;
}
export default function Collapsible({ trigger, children, className, rootClassName, contentClassName, ...props }: CollapsibleProps) {
  return (
    <CollapsiblePrimitive.Root className={rootClassName} {...props}>
      <CollapsiblePrimitive.Trigger asChild>{trigger}</CollapsiblePrimitive.Trigger>
      <CollapsiblePrimitive.Content
        className={cn(
          'data-[state=open]:animate-collapsible-slide-down data-[state=closed]:animate-collapsible-slide-up overflow-hidden',
          contentClassName
        )}>
        <div className={className}>{children}</div>
      </CollapsiblePrimitive.Content>
    </CollapsiblePrimitive.Root>
  );
}
