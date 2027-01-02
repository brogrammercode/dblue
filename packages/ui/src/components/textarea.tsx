import type { ComponentProps } from 'react';
import { cn } from '../lib/utils';

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea {...props} data-slot="textarea" className={cn(
    'min-h-10 w-full rounded-[9px] border border-input-border bg-surface px-3 py-2 text-[13.5px] text-text outline-none placeholder:text-placeholder focus-visible:border-border-strong focus-visible:ring-2 focus-visible:ring-text/10 disabled:opacity-50',
    className,
  )} />;
}
