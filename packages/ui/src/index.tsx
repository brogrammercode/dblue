import { LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';

const BUTTON_VARIANTS = {
  primary: 'border-transparent bg-primary text-white hover:bg-primary-hover',
  secondary: 'border-border-strong bg-surface text-text hover:bg-hover',
  ghost: 'border-transparent text-text hover:bg-hover',
} as const;

export function Button({ pending = false, variant = 'primary', disabled, className = '', children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { pending?: boolean; variant?: 'primary' | 'secondary' | 'ghost' }) {
  return <button type="button" {...props} className={`relative inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 font-semibold whitespace-nowrap disabled:cursor-default disabled:opacity-65 md:min-h-9 ${BUTTON_VARIANTS[variant]} ${className}`} aria-busy={pending} disabled={disabled || pending}>
    <span className={pending ? 'opacity-0' : undefined}>{children}</span>
    {pending && <LoaderCircle className="pointer-events-none absolute inset-0 m-auto animate-spin motion-reduce:animate-none" size={14} aria-hidden="true" />}
  </button>;
}

export function Skeleton({ rows = 3, label = 'Loading content' }: { rows?: number; label?: string }) {
  return <div className="grid gap-3" role="status" aria-label={label}>
    {Array.from({ length: rows }, (_, index) => <div key={index} className="min-h-9 rounded-lg bg-skeleton nth-[3n+1]:w-[74%]" aria-hidden="true" />)}
  </div>;
}

export function Panel({ title, refreshing, children }: { title?: string; refreshing?: boolean; children: ReactNode }) {
  return <section className="grid gap-3 rounded-xl border border-border bg-surface p-5">
    {title && <h2>{title} {refreshing && <small className="ml-2 text-xs font-medium text-text-muted" role="status">Refreshing…</small>}</h2>}
    {children}
  </section>;
}

export function Alert({ children }: { children: ReactNode }) { return <div className="rounded-lg bg-danger-bg p-3 text-danger-fg" role="alert">{children}</div>; }

type GoogleApi = {
  initialize: (options: { client_id: string; nonce: string; callback: (result: { credential: string }) => void }) => void;
  renderButton: (element: HTMLElement, options: { theme: string; size: string }) => void;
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
      google.initialize({ client_id: clientId, nonce, callback: ({ credential }) => callback.current(credential) });
      google.renderButton(mount.current, { theme: 'outline', size: 'large' });
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [clientId, nonce, attempt]);
  return <><div ref={mount} />{error && <Alert>Google sign-in could not load. <Button variant="secondary" onClick={() => setAttempt(value => value + 1)}>Retry</Button></Alert>}</>;
}
