import { type ReactNode } from 'react';
import { cn } from '../lib/utils';
import { Dialog } from './dialog';
import { Button } from '../index';

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'positive',
  pending = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'positive' | 'destructive';
  pending?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!pending) onClose();
      }}
      title={title}
      className="max-w-[440px]"
    >
      <div className="text-[13.5px]/5 text-text-secondary">{description}</div>
      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button variant="secondary" disabled={pending} onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button
          pending={pending}
          onClick={onConfirm}
          className={cn(
            tone === 'destructive' &&
              'border-menu-danger-fg bg-menu-danger-fg text-white shadow-[0_1px_2px_rgba(15,18,25,0.18)] hover:border-[#b91c1c] hover:bg-[#b91c1c] active:border-[#991b1b] active:bg-[#991b1b]',
          )}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
