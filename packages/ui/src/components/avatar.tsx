import { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { cn } from '../lib/utils';
import { ConfirmDialog } from './confirm-dialog';
import { Dialog } from './dialog';
import { Button, InputField } from '../index';
import { TopBarButton } from './workspace-shell';

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const SIZE_MAP = {
  xs: 'size-6 text-[10px]',
  sm: 'size-7 text-[11px]',
  md: 'size-8 text-[11.5px]',
  lg: 'size-9 text-[12px]',
  xl: 'size-12 text-[14px]',
} as const;

export function Avatar({
  src,
  name,
  size = 'md',
  className,
}: {
  src?: string | null;
  name: string;
  size?: keyof typeof SIZE_MAP;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImage = Boolean(src && src.startsWith('https://') && !failed);

  if (showImage) {
    return (
      <img
        src={src!}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={cn(
          'shrink-0 rounded-full border border-border bg-muted object-cover',
          SIZE_MAP[size],
          className,
        )}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full border border-border bg-muted font-semibold text-text select-none',
        SIZE_MAP[size],
        className,
      )}
    >
      {getInitials(name)}
    </span>
  );
}

export function ProfileCard({
  name,
  email,
  avatarUrl,
  onEdit,
}: {
  name: string;
  email: string;
  avatarUrl?: string | null;
  onEdit: () => void;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-[10px] border border-border bg-surface p-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      <Avatar src={avatarUrl} name={name || email} size="md" />
      <div className="grid min-w-0 flex-1">
        <span className="truncate text-[13px]/4 font-medium text-text">{name}</span>
        <span className="truncate text-[11.5px]/4 text-text-muted">{email}</span>
      </div>
      <TopBarButton aria-label="Edit profile" title="Edit profile" onClick={onEdit}>
        <Pencil className="size-3.5" strokeWidth={1.7} aria-hidden="true" />
      </TopBarButton>
    </div>
  );
}

export function ProfileDialog({
  open,
  onClose,
  name: initialName,
  email,
  avatarUrl: initialAvatarUrl,
  pending = false,
  onSave,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  email: string;
  avatarUrl?: string | null;
  pending?: boolean;
  onSave: (payload: { name: string; avatarUrl: string | null }) => void;
  onError?: (message: string) => void;
}) {
  const [name, setName] = useState(initialName);
  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl ?? '');
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setAvatarUrl(initialAvatarUrl ?? '');
      setConfirmOpen(false);
    }
  }, [initialAvatarUrl, initialName, open]);

  const trimmedName = name.trim();
  const trimmedAvatar = avatarUrl.trim();
  const normalizedAvatar = trimmedAvatar.length > 0 ? trimmedAvatar : null;
  const dirty = trimmedName !== initialName || normalizedAvatar !== (initialAvatarUrl ?? null);

  return (
    <>
      <Dialog
        open={open}
        onClose={() => {
          if (!pending) onClose();
        }}
        title="Profile details"
        description="Update your display name and profile picture."
        className="max-w-[460px]"
      >
        <div className="flex items-center gap-3.5 rounded-[12px] border border-border bg-muted/50 p-3.5">
          <Avatar src={normalizedAvatar} name={trimmedName || email} size="xl" />
          <div className="grid min-w-0 flex-1 gap-0.5">
            <span className="truncate text-[14px]/5 font-semibold text-text">{trimmedName || email}</span>
            <span className="truncate text-[12.5px]/4 text-text-muted">{email}</span>
          </div>
          {normalizedAvatar && (
            <Button
              variant="secondary"
              className="h-8 min-h-8 shrink-0 rounded-[7px] px-2.5 py-0 text-[12px]"
              onClick={() => setAvatarUrl('')}
            >
              Remove
            </Button>
          )}
        </div>

        <form
          className="grid gap-4"
          onSubmit={event => {
            event.preventDefault();
            if (!trimmedName) {
              onError?.('Enter your display name.');
              return;
            }
            if (normalizedAvatar && !normalizedAvatar.startsWith('https://')) {
              onError?.('Avatar URL must start with https://');
              return;
            }
            setConfirmOpen(true);
          }}
        >
          <InputField
            label="Display name"
            autoFocus
            required
            maxLength={120}
            value={name}
            onChange={event => setName(event.target.value)}
          />
          <InputField
            label="Avatar URL"
            placeholder="https://lh3.googleusercontent.com/…"
            type="url"
            maxLength={2048}
            value={avatarUrl}
            onChange={event => setAvatarUrl(event.target.value)}
          />
          <InputField
            label="Email address"
            value={email}
            readOnly
          />
          <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
            <Button variant="secondary" disabled={pending} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!dirty} pending={pending}>
              Save changes
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        pending={pending}
        title="Save profile changes?"
        description={<>Update your profile details for <strong>{email}</strong>?</>}
        confirmLabel="Save changes"
        onConfirm={() => {
          setConfirmOpen(false);
          onSave({ name: trimmedName, avatarUrl: normalizedAvatar });
        }}
      />
    </>
  );
}
