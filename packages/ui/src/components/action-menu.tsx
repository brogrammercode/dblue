import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { ChevronRight, Trash2 } from 'lucide-react';
import { cn } from '../lib/utils';

type ActionMenuContextValue = {
  close: () => void;
};

const ActionMenuContext = createContext<ActionMenuContextValue>({
  close: () => {},
});

export function ActionMenu({
  trigger,
  align = 'end',
  label = 'Actions',
  className,
  children,
}: {
  trigger: (props: { open: boolean; toggle: () => void; 'aria-expanded': boolean; 'aria-haspopup': 'menu' }) => ReactNode;
  align?: 'start' | 'end';
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen(prev => !prev), []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [],
    );
    if (items.length === 0) return;
    const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(currentIndex + 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(currentIndex - 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  return (
    <ActionMenuContext.Provider value={{ close }}>
      <div ref={rootRef} className="relative inline-flex">
        {trigger({ open, toggle, 'aria-expanded': open, 'aria-haspopup': 'menu' })}
        {open && (
          <div
            ref={menuRef}
            role="menu"
            aria-label={label}
            onKeyDown={handleMenuKeyDown}
            className={cn(
              'absolute top-[calc(100%+6px)] z-50 min-w-[232px] max-w-[280px] overflow-hidden rounded-[16px] border border-menu-border bg-surface p-0 text-menu-label shadow-[0_12px_32px_-8px_rgba(15,18,25,0.12),0_2px_8px_-2px_rgba(15,18,25,0.06)]',
              align === 'end' ? 'right-0' : 'left-0',
              className,
            )}
          >
            {children}
          </div>
        )}
      </div>
    </ActionMenuContext.Provider>
  );
}

export function ActionMenuGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('py-1.5', className)}>{children}</div>;
}

export function ActionMenuSeparator() {
  return <div role="separator" className="h-px w-full bg-menu-divider" />;
}

export function ActionMenuItem({
  icon,
  shortcut,
  hasSubmenu = false,
  disabled = false,
  closeOnSelect = true,
  onSelect,
  className,
  children,
}: {
  icon?: ReactNode;
  shortcut?: string;
  hasSubmenu?: boolean;
  disabled?: boolean;
  closeOnSelect?: boolean;
  onSelect?: () => void;
  className?: string;
  children: ReactNode;
}) {
  const { close } = useContext(ActionMenuContext);
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        onSelect?.();
        if (closeOnSelect) close();
      }}
      className={cn(
        'mx-1.5 flex h-[38px] w-[calc(100%-12px)] cursor-pointer items-center gap-3 rounded-[10px] px-2.5 text-left text-[14px]/5 font-[450] text-menu-label transition-colors hover:bg-menu-hover focus-visible:bg-menu-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-45',
        className,
      )}
    >
      {icon && (
        <span className="inline-flex size-[17px] shrink-0 items-center justify-center text-menu-icon [&_svg]:size-[17px] [&_svg]:stroke-[1.6]">
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {shortcut && (
        <span className="shrink-0 font-sans text-[12px]/4 font-normal tracking-[0.02em] text-menu-shortcut">
          {shortcut}
        </span>
      )}
      <span className="flex w-3.5 shrink-0 items-center justify-center text-primary">
        {hasSubmenu && <ChevronRight className="size-3.5" strokeWidth={2} aria-hidden="true" />}
      </span>
    </button>
  );
}

export function HoldToDeleteItem({
  label = 'Hold to delete',
  shortcut,
  holdDurationMs = 1200,
  disabled = false,
  onComplete,
}: {
  label?: string;
  shortcut?: string;
  holdDurationMs?: number;
  disabled?: boolean;
  onComplete: () => void;
}) {
  const { close } = useContext(ActionMenuContext);
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<number | null>(null);

  const cancelHold = useCallback(() => {
    setHolding(false);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startHold = useCallback(() => {
    if (disabled || timerRef.current !== null) return;
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setHolding(false);
      onComplete();
      close();
    }, holdDurationMs);
  }, [close, disabled, holdDurationMs, onComplete]);

  useEffect(() => cancelHold, [cancelHold]);

  return (
    <div className="p-1.5">
      <button
        type="button"
        role="menuitem"
        disabled={disabled}
        onPointerDown={event => {
          if (event.button !== 0) return;
          startHold();
        }}
        onPointerUp={cancelHold}
        onPointerLeave={cancelHold}
        onPointerCancel={cancelHold}
        onBlur={cancelHold}
        onKeyDown={event => {
          if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
            event.preventDefault();
            startHold();
          }
        }}
        onKeyUp={event => {
          if (event.key === ' ' || event.key === 'Enter') cancelHold();
        }}
        className="relative flex h-[40px] w-full cursor-pointer items-center gap-3 overflow-hidden rounded-[10px] bg-menu-danger-bg px-3 text-left transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-menu-danger-fg disabled:pointer-events-none disabled:opacity-45"
      >
        <span
          aria-hidden="true"
          style={{
            width: holding ? '100%' : '0%',
            transitionDuration: holding ? `${holdDurationMs}ms` : '150ms',
          }}
          className="pointer-events-none absolute inset-y-0 left-0 bg-menu-danger-progress transition-[width] ease-linear motion-reduce:transition-none"
        />
        <span className="relative z-10 flex w-full items-center gap-3">
          <Trash2 className="size-[17px] shrink-0 text-menu-danger-fg" strokeWidth={1.7} aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-[14px]/5 font-medium text-menu-danger-fg">
            {label}
          </span>
          {shortcut && (
            <span className="shrink-0 font-sans text-[12px]/4 font-normal tracking-[0.02em] text-text-secondary">
              {shortcut}
            </span>
          )}
          <span className="w-3.5 shrink-0" aria-hidden="true" />
        </span>
      </button>
    </div>
  );
}
