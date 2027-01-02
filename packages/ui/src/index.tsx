import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Alert as ShadcnAlert } from './components/alert';
import { Button as ShadcnButton } from './components/button';
import { Card, CardContent, CardHeader } from './components/card';
import { Input } from './components/input';
import { Label } from './components/label';
import { Skeleton as ShadcnSkeleton } from './components/skeleton';
import { Spinner } from './components/spinner';
import { cn } from './lib/utils';

export { Badge } from './components/badge';
export { Avatar, ProfileCard, ProfileDialog } from './components/avatar';
export { Textarea } from './components/textarea';
export { AuthLayout } from './components/auth-layout';
export { BrandMark } from './components/brand-mark';
export { Dialog } from './components/dialog';
export { ConfirmDialog } from './components/confirm-dialog';
export {
  ActionMenu,
  ActionMenuGroup,
  ActionMenuItem,
  ActionMenuSeparator,
  HoldToDeleteItem,
} from './components/action-menu';
export {
  ToastViewport,
  toast,
  pushToast,
  dismissToast,
  clearToasts,
  type ToastVariant,
  type ToastOptions,
  type ToastItem,
  type ToastAction,
} from './components/toast';
export {
  CompactCard,
  ContextTab,
  ContextTabs,
  ShortcutHint,
  SidePanel,
  SidebarBadge,
  SidebarCount,
  SidebarSection,
  TagChip,
  TopBarButton,
  WorkspaceShell,
  railItemClassName,
  sidebarItemClassName,
} from './components/workspace-shell';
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
    variant === 'primary' && 'h-auto min-h-10 cursor-pointer px-3.5 py-2 text-[13.5px]/5 font-medium',
    variant === 'secondary' && 'h-auto min-h-10 cursor-pointer px-3.5 py-2 text-[13.5px]/5 font-medium',
    variant === 'ghost' && 'h-auto min-h-10 cursor-pointer px-3 py-2 text-[13.5px]/5 font-medium',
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

export function InputField({ label, id, type, className, showReveal = true, ...props }: ComponentProps<typeof Input> & { label: ReactNode; showReveal?: boolean }) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const isPassword = type === 'password' && showReveal;
  const [revealed, setRevealed] = useState(false);
  const inputClasses = cn(
    'h-10 rounded-[9px] border-input-border bg-surface px-3 text-[13.5px] text-text shadow-[0_1px_2px_rgba(0,0,0,0.02)] placeholder:text-placeholder read-only:bg-surface read-only:text-text-secondary focus-visible:border-border-strong focus-visible:ring-2 focus-visible:ring-text/10 md:text-[13.5px]',
    isPassword && 'pr-10',
    className,
  );
  return <div className="grid gap-1.5">
    <Label htmlFor={inputId} className="flex items-center gap-1.5 text-[13px]/4 font-medium text-[#18181b]">{label}</Label>
    {isPassword ? (
      <div className="relative">
        <Input {...props} id={inputId} type={revealed ? 'text' : 'password'} className={inputClasses} />
        <button
          type="button"
          onClick={() => setRevealed(value => !value)}
          aria-label={revealed ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 inline-flex w-10 cursor-pointer items-center justify-center rounded-r-[9px] text-text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus"
        >
          {revealed ? <Eye className="size-4" aria-hidden="true" /> : <EyeOff className="size-4" aria-hidden="true" />}
        </button>
      </div>
    ) : (
      <Input {...props} id={inputId} type={type} className={inputClasses} />
    )}
  </div>;
}

export function AuthDivider({ label = 'OR' }: { label?: string }) {
  return <div className="flex items-center gap-3 text-[11px] font-medium tracking-[0.04em] text-placeholder uppercase" aria-hidden="true">
    <span className="h-px flex-1 bg-auth-footer-border" />
    <span>{label}</span>
    <span className="h-px flex-1 bg-auth-footer-border" />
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
  return <Card className="min-w-0 gap-3 overflow-visible rounded-[12px] border border-border bg-surface py-5 text-[13.5px]/[20px] shadow-none ring-0">
    {title && <CardHeader className="px-5"><h2>{title} {refreshing && <small className="ml-2 text-xs font-medium text-text-muted" role="status">Refreshing&hellip;</small>}</h2></CardHeader>}
    <CardContent className="grid gap-3 px-5">{children}</CardContent>
  </Card>;
}

export function Alert({ children }: { children: ReactNode }) {
  return <ShadcnAlert variant="destructive" className="gap-2 rounded-[9px] border-transparent bg-danger-bg p-3 text-[13px]/5 text-danger-fg">{children}</ShadcnAlert>;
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
