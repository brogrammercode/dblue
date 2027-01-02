import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, PanelLeft, X } from 'lucide-react';
import { cn } from '../lib/utils';

const SIDEBAR_MIN_WIDTH = 192;
const SIDEBAR_MAX_WIDTH = 360;
const SIDEBAR_DEFAULT_WIDTH = 272;
const SIDEBAR_KEYBOARD_STEP = 16;
const SIDEBAR_WIDTH_SHORTCUTS = {
  ArrowLeft: -SIDEBAR_KEYBOARD_STEP,
  ArrowRight: SIDEBAR_KEYBOARD_STEP,
} as const;

function clampSidebarWidth(width: number) {
  return Math.round(Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width)));
}

export function WorkspaceShell({
  railLabel = 'Primary',
  rail,
  railFooter,
  sidebarLabel = 'Navigation',
  sidebarHeader,
  sidebar,
  sidebarFooter,
  title,
  headerMeta,
  headerActions,
  subHeader,
  inspector,
  inspectorLabel = 'Inspector',
  onCloseInspector,
  children,
}: {
  railLabel?: string;
  rail: ReactNode;
  railFooter?: ReactNode;
  sidebarLabel?: string;
  sidebarHeader: ReactNode;
  sidebar: ReactNode;
  sidebarFooter?: ReactNode;
  title: ReactNode;
  headerMeta?: ReactNode;
  headerActions?: ReactNode;
  subHeader?: ReactNode;
  inspector?: ReactNode;
  inspectorLabel?: string;
  onCloseInspector?: () => void;
  children: ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_DEFAULT_WIDTH);
  const sidebarId = useId();
  const drag = useRef<{ pointerId: number; startX: number; startWidth: number } | null>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  useEffect(() => {
    if (!inspector || !onCloseInspector) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseInspector();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspector, onCloseInspector]);

  return (
    <div
      data-inspector={inspector ? 'open' : 'closed'}
      className={cn(
        'flex min-h-svh bg-shell-bg text-text md:h-svh md:overflow-hidden',
        inspector && 'lg:[--toast-bottom:88px]',
      )}
    >
      {/* Zone 1: Far-left icon rail (52px) */}
      <nav
        aria-label={railLabel}
        className="hidden w-[52px] shrink-0 flex-col items-center gap-1 bg-rail py-2.5 md:flex"
      >
        <div className="flex flex-col items-center gap-1">{rail}</div>
        {railFooter && (
          <div className="mt-auto flex flex-col items-center gap-1 pt-2">{railFooter}</div>
        )}
      </nav>

      {/* Zone 2: Collapsible, resizable desktop sidebar */}
      {sidebarOpen && (
        <aside
          id={sidebarId}
          aria-label={sidebarLabel}
          className="relative hidden shrink-0 flex-col bg-rail pr-2 pb-2.5 pl-1 md:flex"
          style={{ width: sidebarWidth }}
        >
          <div className="flex h-[52px] shrink-0 items-center justify-between gap-2 px-2">
            {sidebarHeader}
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1">
            {sidebar}
          </div>
          {sidebarFooter && (
            <div className="mt-auto shrink-0 px-2 pt-3">{sidebarFooter}</div>
          )}
          <div
            role="separator"
            aria-label="Resize secondary navigation"
            aria-orientation="vertical"
            aria-controls={sidebarId}
            aria-valuemin={SIDEBAR_MIN_WIDTH}
            aria-valuemax={SIDEBAR_MAX_WIDTH}
            aria-valuenow={sidebarWidth}
            aria-valuetext={`${sidebarWidth} pixels`}
            tabIndex={0}
            className="absolute inset-y-2 right-0 z-10 w-2 touch-none cursor-col-resize select-none rounded-sm before:pointer-events-none before:absolute before:inset-y-0 before:right-0 before:w-px before:bg-border hover:before:bg-primary focus-visible:outline-2 focus-visible:outline-primary"
            onPointerDown={event => {
              if (!event.isPrimary || event.button !== 0) return;
              event.preventDefault();
              event.currentTarget.focus();
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = { pointerId: event.pointerId, startX: event.clientX, startWidth: sidebarWidth };
            }}
            onPointerMove={event => {
              const start = drag.current;
              if (start?.pointerId === event.pointerId) {
                setSidebarWidth(clampSidebarWidth(start.startWidth + event.clientX - start.startX));
              }
            }}
            onLostPointerCapture={() => { drag.current = null; }}
            onKeyDown={event => {
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                const delta = SIDEBAR_WIDTH_SHORTCUTS[event.key];
                setSidebarWidth(width => clampSidebarWidth(width + delta));
              } else if (event.key === 'Home' || event.key === 'End') {
                event.preventDefault();
                setSidebarWidth(event.key === 'Home' ? SIDEBAR_MIN_WIDTH : SIDEBAR_MAX_WIDTH);
              }
            }}
            onDoubleClick={() => setSidebarWidth(SIDEBAR_DEFAULT_WIDTH)}
          />
        </aside>
      )}

      {/* Mobile slide-over navigation drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label={sidebarLabel}>
          <button
            type="button"
            aria-label="Close navigation"
            className="fixed inset-0 bg-black/20"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[280px] max-w-[85vw] flex-col border-r border-border bg-rail px-2 pb-4 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.18)]">
            <div className="flex h-[52px] shrink-0 items-center justify-between gap-2 px-2">
              {sidebarHeader}
              <TopBarButton aria-label="Close navigation" onClick={() => setMobileOpen(false)}>
                <X className="size-4" aria-hidden="true" />
              </TopBarButton>
            </div>
            <div
              className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1"
              onClick={event => {
                if ((event.target as HTMLElement).closest('a')) setMobileOpen(false);
              }}
            >
              {sidebar}
            </div>
            {sidebarFooter && (
              <div className="mt-auto shrink-0 px-2 pt-3" onClick={event => {
                if ((event.target as HTMLElement).closest('a,[data-close-navigation]')) setMobileOpen(false);
              }}>{sidebarFooter}</div>
            )}
          </aside>
        </div>
      )}

      {/* Zone 3 (+ optional Zone 4 right inspector): Inset rounded white workspace panel */}
      <div className="flex min-w-0 flex-1 overflow-hidden bg-surface md:my-2 md:mr-2 md:rounded-[12px] md:border md:border-border">
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3 md:px-4">
            <div className="flex min-w-0 items-center gap-2">
              <TopBarButton
                aria-label={sidebarOpen ? 'Toggle sidebar' : 'Expand sidebar'}
                aria-expanded={sidebarOpen}
                className="hidden md:inline-flex"
                onClick={() => setSidebarOpen(value => !value)}
              >
                <PanelLeft className="size-4" aria-hidden="true" />
              </TopBarButton>
              <TopBarButton
                aria-label="Open navigation"
                aria-expanded={mobileOpen}
                className="md:hidden"
                onClick={() => setMobileOpen(true)}
              >
                <PanelLeft className="size-4" aria-hidden="true" />
              </TopBarButton>
              <div className="truncate text-[13.5px]/5 font-medium text-text">{title}</div>
              {headerMeta && (
                <div className="hidden min-w-0 items-center gap-1.5 sm:flex">{headerMeta}</div>
              )}
            </div>
            {headerActions && (
              <div className="flex shrink-0 items-center gap-1.5">{headerActions}</div>
            )}
          </header>
          {subHeader}
          <main className="flex-1 overflow-auto">
            <div className="grid w-full gap-5 px-4 py-5 md:px-6 md:py-6">
              {children}
            </div>
          </main>
        </div>

        {/* Zone 4: Full-height right inspector / secondary view (docked >= lg) */}
        {inspector && (
          <aside
            aria-label={inspectorLabel}
            className="hidden w-[380px] shrink-0 flex-col border-l border-border bg-surface lg:flex"
          >
            {inspector}
          </aside>
        )}
      </div>

      {/* Zone 4 slide-over drawer (< lg) */}
      {inspector && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden" role="dialog" aria-modal="true" aria-label={inspectorLabel}>
          <button
            type="button"
            aria-label="Close panel"
            className="fixed inset-0 bg-black/20"
            onClick={onCloseInspector}
          />
          <aside className="relative z-10 flex h-full w-[380px] max-w-[92vw] flex-col border-l border-border bg-surface shadow-[-12px_0_32px_-12px_rgba(0,0,0,0.16)]">
            {inspector}
          </aside>
        </div>
      )}
    </div>
  );
}

export function SidePanel({
  title,
  description,
  badge,
  onClose,
  footer,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  badge?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-[52px] shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-[14px]/5 font-semibold text-text">{title}</h2>
            {badge}
          </div>
          {description && (
            <p className="truncate text-[12px]/4 text-text-muted">{description}</p>
          )}
        </div>
        <TopBarButton aria-label="Close panel" onClick={onClose}>
          <X className="size-4" aria-hidden="true" />
        </TopBarButton>
      </div>
      <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-5 py-5">
        {children}
      </div>
      {footer && (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-surface px-5 py-3.5">
          {footer}
        </div>
      )}
    </div>
  );
}

export function ContextTabs({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <nav
      aria-label={label}
      className="flex h-10 shrink-0 items-center gap-1 overflow-x-auto border-b border-border bg-surface px-3 md:px-6"
    >
      {children}
    </nav>
  );
}

export function ContextTab({
  active = false,
  count,
  children,
  className,
  type = 'button',
  ...props
}: React.ComponentProps<'button'> & { active?: boolean; count?: number }) {
  return (
    <button
      type={type}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'inline-flex h-full shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-2.5 text-[13px]/4 font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus',
        active
          ? 'border-primary text-text'
          : 'border-transparent text-text-muted hover:text-text',
        className,
      )}
      {...props}
    >
      <span>{children}</span>
      {count !== undefined && (
        <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] bg-muted px-1 text-[10.5px]/4 font-medium text-text-secondary tabular-nums">
          {count}
        </span>
      )}
    </button>
  );
}

export function TopBarButton({
  className,
  type = 'button',
  ...props
}: React.ComponentProps<'button'>) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[7px] text-text-secondary transition-colors hover:bg-hover hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export const railItemClassName =
  'inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-text-secondary transition-colors hover:bg-hover hover:text-text aria-[current]:bg-selected aria-[current]:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

export const sidebarItemClassName =
  'flex h-8 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2.5 text-[13px]/4 font-medium text-text-secondary transition-colors hover:bg-hover hover:text-text aria-[current]:bg-selected aria-[current]:text-text focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus';

export function SidebarSection({
  title,
  action,
  defaultOpen = true,
  children,
}: {
  title: string;
  action?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="mt-4 first:mt-1">
      <div className="mb-1 flex items-center justify-between gap-1 px-2">
        <button
          type="button"
          onClick={() => setOpen(value => !value)}
          aria-expanded={open}
          className="inline-flex min-w-0 cursor-pointer items-center gap-1 rounded-[5px] py-0.5 text-[11px]/4 font-medium tracking-[0.04em] text-text-muted uppercase transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {open ? (
            <ChevronDown className="size-3 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="size-3 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">{title}</span>
        </button>
        {action && <div className="flex shrink-0 items-center">{action}</div>}
      </div>
      {open && <div className="grid gap-0.5">{children}</div>}
    </section>
  );
}

export function SidebarBadge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-[5px] bg-[#eceef1] px-1.5 py-0.5 text-[10px]/3 font-semibold tracking-[0.03em] text-text-secondary uppercase',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SidebarCount({ children }: { children: ReactNode }) {
  return (
    <span className="shrink-0 text-[12px]/4 font-normal text-text-muted tabular-nums">
      {children}
    </span>
  );
}

export function ShortcutHint({ children }: { children: ReactNode }) {
  return (
    <span className="shrink-0 font-mono text-[11px]/4 font-normal text-placeholder">
      {children}
    </span>
  );
}

export function TagChip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[6px] border border-border bg-muted px-2 py-0.5 text-[11.5px]/4 font-medium text-text-secondary',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function CompactCard({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'min-w-0 rounded-[12px] border border-border bg-surface p-4 text-[13.5px]/5 transition-colors',
        className,
      )}
      {...props}
    />
  );
}
