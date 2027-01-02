import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '../lib/utils';
import { TopBarButton } from './workspace-shell';

export function Dialog({
  open,
  onClose,
  title,
  description,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      onClick={event => {
        if (event.target === ref.current) onClose();
      }}
      className={cn(
        'fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-[492px] overflow-hidden rounded-[20px] border border-border bg-surface p-0 text-text shadow-[0_18px_48px_-16px_rgba(0,0,0,0.16)] backdrop:bg-black/20',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3 px-6 pt-6 pb-4">
        <div className="grid gap-0.5">
          <h2 id={titleId} className="text-[18px]/6 font-semibold tracking-[-0.02em] text-text">
            {title}
          </h2>
          {description && (
            <p id={descriptionId} className="text-[13px]/5 text-text-muted">
              {description}
            </p>
          )}
        </div>
        <TopBarButton aria-label="Close dialog" onClick={onClose}>
          <X className="size-4" aria-hidden="true" />
        </TopBarButton>
      </div>
      <div className="grid gap-5 px-6 pb-6">{children}</div>
    </dialog>
  );
}
