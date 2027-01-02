import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AlertCircle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cn } from '../lib/utils';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export type ToastAction = {
  label: string;
  onClick: () => void;
};

export type ToastOptions = {
  message: string;
  variant?: ToastVariant;
  duration?: number;
  action?: ToastAction;
};

export type ToastItem = {
  id: string;
  message: string;
  variant: ToastVariant;
  duration: number;
  action?: ToastAction;
  createdAt: number;
};

const DEFAULT_DURATION = 4000;
const ERROR_DURATION = 5000;
const MAX_QUEUED_TOASTS = 12;
const MAX_PEEK_LAYERS = 3;

let nextToastId = 1;
let toasts: ToastItem[] = [];
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return toasts;
}

export function pushToast(options: ToastOptions): string {
  const id = `toast-${nextToastId++}`;
  const variant = options.variant ?? 'info';
  const duration = options.duration ?? (variant === 'error' ? ERROR_DURATION : DEFAULT_DURATION);
  const item: ToastItem = {
    id,
    message: options.message,
    variant,
    duration,
    action: options.action,
    createdAt: Date.now(),
  };
  toasts = [item, ...toasts].slice(0, MAX_QUEUED_TOASTS);
  emit();
  return id;
}

export function dismissToast(id: string) {
  const next = toasts.filter(item => item.id !== id);
  if (next.length !== toasts.length) {
    toasts = next;
    emit();
  }
}

export function clearToasts() {
  if (toasts.length === 0) return;
  toasts = [];
  emit();
}

export const toast = Object.assign(pushToast, {
  success: (message: string, opts?: Omit<ToastOptions, 'message' | 'variant'>) =>
    pushToast({ ...opts, message, variant: 'success' }),
  error: (message: string, opts?: Omit<ToastOptions, 'message' | 'variant'>) =>
    pushToast({ ...opts, message, variant: 'error' }),
  warning: (message: string, opts?: Omit<ToastOptions, 'message' | 'variant'>) =>
    pushToast({ ...opts, message, variant: 'warning' }),
  info: (message: string, opts?: Omit<ToastOptions, 'message' | 'variant'>) =>
    pushToast({ ...opts, message, variant: 'info' }),
  dismiss: dismissToast,
  clear: clearToasts,
});

function ToastIcon({ variant }: { variant: ToastVariant }) {
  switch (variant) {
    case 'success':
      return <CheckCircle2 className="size-5 shrink-0 text-toast-success" strokeWidth={1.75} aria-hidden="true" />;
    case 'error':
      return <XCircle className="size-5 shrink-0 text-toast-error" strokeWidth={1.75} aria-hidden="true" />;
    case 'warning':
      return <AlertCircle className="size-5 shrink-0 text-toast-warning" strokeWidth={1.75} aria-hidden="true" />;
    default:
      return <Info className="size-5 shrink-0 text-text-muted" strokeWidth={1.75} aria-hidden="true" />;
  }
}

function ToastCard({
  item,
  paused,
  interactive = true,
  className,
  style,
}: {
  item: ToastItem;
  paused: boolean;
  interactive?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const remainingRef = useRef(item.duration);
  const startedAtRef = useRef(Date.now());

  useEffect(() => {
    if (!interactive || item.duration <= 0) return;
    if (paused) {
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAtRef.current));
      return;
    }
    startedAtRef.current = Date.now();
    const timer = window.setTimeout(() => {
      dismissToast(item.id);
    }, Math.max(250, remainingRef.current));
    return () => window.clearTimeout(timer);
  }, [interactive, item.duration, item.id, paused]);

  const isError = item.variant === 'error';

  return (
    <div
      role={interactive ? (isError ? 'alert' : 'status') : undefined}
      aria-live={interactive ? (isError ? 'assertive' : 'polite') : undefined}
      aria-atomic={interactive ? true : undefined}
      aria-hidden={interactive ? undefined : true}
      data-slot="toast"
      data-variant={item.variant}
      style={style}
      className={cn(
        'pointer-events-auto flex min-h-[48px] w-full items-center gap-3 rounded-[14px] border border-toast-border bg-surface px-4 py-3 text-text shadow-[0_8px_24px_-6px_rgba(15,18,25,0.08),0_2px_6px_-1px_rgba(15,18,25,0.04)] transition-all duration-200 motion-reduce:transition-none',
        !interactive && 'pointer-events-none select-none',
        className,
      )}
    >
      <ToastIcon variant={item.variant} />
      <span className="min-w-0 flex-1 text-[14px]/5 font-[450] text-[#27272a]">
        {item.message}
      </span>
      {interactive && item.action && (
        <button
          type="button"
          onClick={() => {
            item.action?.onClick();
            dismissToast(item.id);
          }}
          className="shrink-0 cursor-pointer rounded-[6px] px-1.5 py-0.5 text-[12.5px]/4 font-medium text-text underline underline-offset-2 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {item.action.label}
        </button>
      )}
      {interactive && (
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => dismissToast(item.id)}
          className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-toast-close transition-colors hover:bg-canvas hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <X className="size-4" strokeWidth={1.6} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function ToastViewport() {
  const items = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const [paused, setPaused] = useState(false);

  if (items.length === 0) return null;

  const first = items[0];
  const second = items[1];
  const stacked = items.slice(2, 2 + MAX_PEEK_LAYERS);
  const bottomPad = stacked.length * 6;

  return (
    <section
      aria-label="Notifications"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      style={{ paddingBottom: bottomPad }}
      className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[340px] max-w-[calc(100vw-32px)] flex-col items-stretch lg:bottom-[var(--toast-bottom,16px)]"
    >
      {/* Toast #1 — newest / front */}
      <div className={cn('relative z-50', second && 'mb-2.5')}>
        <ToastCard key={first.id} item={first} paused={paused} />
      </div>

      {/* Toast #2 — second visible + 3rd+ stacked behind peeking left, right, and bottom */}
      {second && (
        <div className="relative">
          {stacked.map((item, idx) => {
            const depth = idx + 1;
            return (
              <ToastCard
                key={item.id}
                item={item}
                paused={true}
                interactive={false}
                className="absolute top-0 left-1/2 overflow-hidden"
                style={{
                  width: `calc(100% - ${depth * 14}px)`,
                  transform: `translate(-50%, ${depth * 6}px)`,
                  zIndex: 40 - depth,
                  opacity: Math.max(0.76, 1 - depth * 0.08),
                  height: '100%',
                }}
              />
            );
          })}
          <div className="relative z-40">
            <ToastCard key={second.id} item={second} paused={paused} />
          </div>
        </div>
      )}
    </section>
  );
}
