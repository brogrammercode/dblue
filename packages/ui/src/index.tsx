import { useId, type ComponentProps, type ReactNode } from 'react';
import { Alert as ShadcnAlert } from './components/alert';
import { Button as ShadcnButton } from './components/button';
import { Card, CardContent, CardHeader } from './components/card';
import { Input } from './components/input';
import { Label } from './components/label';
import { Skeleton as ShadcnSkeleton } from './components/skeleton';
import { Spinner } from './components/spinner';
import { cn } from './lib/utils';

export { Badge } from './components/badge';
export { AuthLayout } from './components/auth-layout';
export { Card, CardContent, CardDescription } from './components/card';
export { Checkbox } from './components/checkbox';
export { Item } from './components/item';
export { Label } from './components/label';

type ButtonProps = Omit<ComponentProps<typeof ShadcnButton>, 'variant' | 'size'> & {
  pending?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost' | 'day';
};

export function Button({ pending = false, variant = 'primary', asChild, disabled, className, children, type = 'button', ...props }: ButtonProps) {
  const style = variant === 'primary' ? 'default' : variant === 'secondary' ? 'outline' : variant;
  const classes = cn(
    variant === 'primary' && 'h-auto min-h-11 cursor-pointer px-4 py-2.5 text-sm/5 font-medium',
    variant === 'secondary' && 'h-auto min-h-10 cursor-pointer px-4 py-2 text-sm/5 font-medium',
    variant === 'ghost' && 'h-auto min-h-10 cursor-pointer px-3 py-2 text-sm/5 font-medium',
    className,
  );
  if (asChild) return <ShadcnButton {...props} asChild variant={style} className={classes}>{children}</ShadcnButton>;

  return <ShadcnButton {...props} type={type} variant={style} size={variant === 'day' ? 'day' : 'default'}
    className={cn('relative', classes)} aria-busy={pending || undefined} disabled={disabled || pending}>
    {pending ? <>
      <span className="opacity-0">{children}</span>
      <Spinner className="pointer-events-none absolute inset-0 m-auto size-4 motion-reduce:animate-none" aria-hidden="true" />
    </> : children}
  </ShadcnButton>;
}

export function InputField({ label, id, ...props }: ComponentProps<typeof Input> & { label: ReactNode }) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return <div className="grid gap-1">
    <Label htmlFor={inputId}>{label}</Label>
    <Input {...props} id={inputId} className={cn('min-h-10 bg-surface', props.className)} />
  </div>;
}

export function SkeletonBlock({ className, ...props }: ComponentProps<typeof ShadcnSkeleton>) {
  return <ShadcnSkeleton {...props} aria-hidden="true" className={cn('bg-skeleton motion-reduce:animate-none', className)} />;
}

export function Skeleton({ rows = 3, label = 'Loading content' }: { rows?: number; label?: string }) {
  return <div className="grid gap-3" role="status" aria-label={label}>
    {Array.from({ length: rows }, (_, index) => <SkeletonBlock key={index} className="min-h-10 rounded-[9px] nth-[3n+1]:w-[74%]" />)}
  </div>;
}

export function Panel({ title, refreshing, children }: { title?: string; refreshing?: boolean; children: ReactNode }) {
  return <Card className="min-w-0 gap-3 overflow-visible border border-border py-5 text-[15px]/[23px] ring-0">
    {title && <CardHeader className="px-5"><h2>{title} {refreshing && <small className="ml-2 text-xs font-medium text-text-muted" role="status">Refreshing&hellip;</small>}</h2></CardHeader>}
    <CardContent className="grid gap-3 px-5">{children}</CardContent>
  </Card>;
}

export function Alert({ children }: { children: ReactNode }) {
  return <ShadcnAlert variant="destructive" className="gap-2 border-transparent bg-danger-bg p-3 text-danger-fg">{children}</ShadcnAlert>;
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px] shrink-0">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
      <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
    </svg>
  );
}

export function GoogleButton({
  onClick,
  pending = false,
  disabled = false,
  label = 'Continue with Google',
  className,
}: {
  onClick: () => void;
  pending?: boolean;
  disabled?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <Button
      variant="secondary"
      pending={pending}
      disabled={disabled}
      onClick={onClick}
      className={cn('w-full gap-2.5 text-text', className)}
    >
      <span className="inline-flex items-center justify-center gap-2.5">
        <GoogleMark />
        <span>{label}</span>
      </span>
    </Button>
  );
}
