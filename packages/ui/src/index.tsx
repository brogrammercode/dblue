import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Alert as ShadcnAlert } from './components/alert';
import { Button as ShadcnButton } from './components/button';
import { Card, CardContent, CardHeader } from './components/card';
import { Input } from './components/input';
import { Label } from './components/label';
import { Skeleton as ShadcnSkeleton } from './components/skeleton';
import { Spinner } from './components/spinner';
import { cn } from './lib/utils';

export { Badge } from './components/badge';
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
    variant === 'day' ? undefined : 'min-h-11 cursor-pointer px-3 font-semibold md:min-h-9',
    variant === 'secondary' && 'border-border-strong bg-surface hover:bg-hover',
    variant === 'ghost' && 'hover:bg-hover',
    className,
  );
  if (asChild) return <ShadcnButton {...props} asChild variant={style} className={classes}>{children}</ShadcnButton>;

  return <ShadcnButton {...props} type={type} variant={style} size={variant === 'day' ? 'day' : 'default'}
    className={cn('relative', classes)} aria-busy={pending || undefined} disabled={disabled || pending}>
    {pending ? <>
      <span className="opacity-0">{children}</span>
      <Spinner className="pointer-events-none absolute inset-0 m-auto size-3.5 motion-reduce:animate-none" aria-hidden="true" />
    </> : children}
  </ShadcnButton>;
}

export function InputField({ label, id, ...props }: ComponentProps<typeof Input> & { label: ReactNode }) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return <div className="grid gap-1">
    <Label htmlFor={inputId}>{label}</Label>
    <Input {...props} id={inputId} className={cn('min-h-9 bg-surface', props.className)} />
  </div>;
}

export function SkeletonBlock({ className, ...props }: ComponentProps<typeof ShadcnSkeleton>) {
  return <ShadcnSkeleton {...props} aria-hidden="true" className={cn('bg-skeleton motion-reduce:animate-none', className)} />;
}

export function Skeleton({ rows = 3, label = 'Loading content' }: { rows?: number; label?: string }) {
  return <div className="grid gap-3" role="status" aria-label={label}>
    {Array.from({ length: rows }, (_, index) => <SkeletonBlock key={index} className="min-h-9 rounded-lg nth-[3n+1]:w-[74%]" />)}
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

type GoogleApi = {
  initialize: (options: {
    client_id: string;
    nonce: string;
    use_fedcm_for_button: boolean;
    callback: (result: { credential: string }) => void;
  }) => void;
  renderButton: (element: HTMLElement, options: { theme: string; size: string; width: number }) => void;
};

let googleScript: Promise<GoogleApi> | undefined;
function loadGoogle() {
  googleScript ??= new Promise<GoogleApi>((resolve, reject) => {
    const element = document.createElement('script');
    element.src = 'https://accounts.google.com/gsi/client';
    element.async = true;
    element.onload = () => {
      const google = (window as Window & { google?: { accounts: { id: GoogleApi } } }).google;
      if (google) resolve(google.accounts.id);
      else reject(new Error('Google sign-in is unavailable.'));
    };
    element.onerror = () => { element.remove(); reject(new Error('Google sign-in could not load.')); };
    document.head.append(element);
  }).catch(error => { googleScript = undefined; throw error; });
  return googleScript;
}

export function GoogleButton({ clientId, nonce, onCredential }: { clientId: string; nonce: string; onCredential: (value: string) => void }) {
  const mount = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { callback.current = onCredential; }, [onCredential]);
  useEffect(() => {
    let active = true;
    setError(false);
    void loadGoogle().then(google => {
      if (!active || !mount.current) return;
      mount.current.replaceChildren();
      google.initialize({
        client_id: clientId,
        nonce,
        use_fedcm_for_button: true,
        callback: ({ credential }) => callback.current(credential),
      });
      google.renderButton(mount.current, { theme: 'outline', size: 'large', width: 240 });
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [clientId, nonce, attempt]);
  return <><div ref={mount} />{error && <Alert>Google sign-in could not load. <Button variant="secondary" onClick={() => setAttempt(value => value + 1)}>Retry</Button></Alert>}</>;
}
