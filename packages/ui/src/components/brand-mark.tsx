import { cn } from '../lib/utils';

export function BrandMark({ className }: { className?: string }) {
  return <img src="/dinosaur.png" alt="" width="24" height="24" className={cn('size-6 shrink-0 object-contain', className)} />;
}
