import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, History, Link2, LogOut, Plus, Settings as SettingsIcon, ShieldCheck, Users } from 'lucide-react';
import { api, ApiError, type Account, type AdminAccount, type Audit, type Bootstrap, type Page, type ScheduledJobStatus, type SecretMeta, type Setting } from '@dblue/api-client';
import { AUTH_ERROR_MESSAGES, type AuthErrorCode, QUERY_KEYS, SETTING_KEYS } from '@dblue/constants';
import {
  AuthLayout,
  Avatar,
  Badge,
  BrandMark,
  Button,
  Checkbox,
  ConfirmDialog,
  Dialog,
  GoogleButton,
  InputField,
  Label,
  Panel,
  ProfileCard,
  ProfileDialog,
  SidebarSection,
  Skeleton,
  TagChip,
  ToastViewport,
  WorkspaceShell,
  railItemClassName,
  sidebarItemClassName,
  toast,
} from '@dblue/ui';

export function Admin() {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [profileOpen, setProfileOpen] = useState(false);
  const session = useQuery({ queryKey: [QUERY_KEYS.SESSION], queryFn: ({ signal }) => api<Account>('/me', { signal }) });
  const updateProfile = useMutation({
    mutationFn: (payload: { name: string; avatarUrl: string | null }) =>
      api<Account>('/me', { method: 'PATCH', body: payload }),
    onSuccess: async updated => {
      cache.setQueryData([QUERY_KEYS.SESSION], updated);
      setProfileOpen(false);
      toast.success('Profile updated');
      await cache.invalidateQueries({ queryKey: [QUERY_KEYS.ACCOUNTS] });
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const bootstrap = useQuery({ queryKey: [QUERY_KEYS.BOOTSTRAP], enabled: !session.data?.admin, queryFn: ({ signal }) => api<Bootstrap>('/bootstrap', { signal }) });
  const logout = useMutation({
    mutationFn: () => api('/auth/logout', { method: 'POST' }),
    onSuccess: async () => { await cache.cancelQueries(); cache.clear(); toast.clear(); navigate('/sign-in'); },
    onError: (error: Error) => toast.error(error.message),
  });
  const sessionError = session.error && (!(session.error instanceof ApiError) || session.error.status !== 401)
    ? session.error
    : null;
  const lastSessionError = useRef<Error | null>(null);
  useEffect(() => {
    if (sessionError && lastSessionError.current !== sessionError) {
      lastSessionError.current = sessionError;
      toast.error(sessionError.message, { action: { label: 'Retry', onClick: () => void session.refetch() } });
    } else if (!sessionError) lastSessionError.current = null;
  }, [session, sessionError]);
  const lastBootstrapError = useRef<Error | null>(null);
  useEffect(() => {
    if (bootstrap.error && lastBootstrapError.current !== bootstrap.error) {
      lastBootstrapError.current = bootstrap.error;
      toast.error(bootstrap.error.message, { action: { label: 'Retry', onClick: () => void bootstrap.refetch() } });
    } else if (!bootstrap.error) lastBootstrapError.current = null;
  }, [bootstrap, bootstrap.error]);
  if (session.isPending) return (
    <>
      <AuthLayout brand="Dblue Admin" title="Sign in to Admin">
        <Skeleton label="Checking your session" rows={2} />
      </AuthLayout>
      <ToastViewport />
    </>
  );
  if (sessionError) {
    return (
      <>
        <AuthLayout brand="Dblue Admin" title="Sign in to Admin">
          <Button variant="secondary" onClick={() => void session.refetch()}>Retry</Button>
        </AuthLayout>
        <ToastViewport />
      </>
    );
  }
  if (!session.data || session.error) {
    if (location.pathname !== '/sign-in') return <Navigate to="/sign-in" replace />;
    const setup = Boolean(bootstrap.data?.setupAvailable);
    return (
      <>
        <AuthLayout
          brand="Dblue Admin"
          title={setup ? 'Set up the first administrator' : 'Sign in to Admin'}
          description={setup ? 'Enter the workspace settings, then confirm the administrator’s Google account.' : 'Use the Google account approved for administration.'}
          footer={<span>{setup ? 'First-time setup closes automatically after completion.' : 'Admin access is restricted to approved accounts.'}</span>}
        >
          {bootstrap.isPending && <Skeleton label="Loading sign-in" rows={2} />}
          {bootstrap.error && <Button variant="secondary" onClick={() => void bootstrap.refetch()}>Retry</Button>}
          {bootstrap.data && !bootstrap.error && <Identity setup={setup} />}
        </AuthLayout>
        <ToastViewport />
      </>
    );
  }
  const identity = session.data;
  if (!identity.admin) return (
    <>
      <main className="w-full px-4 py-5 md:px-6 md:py-6"><Panel title="Access denied"><p>This account cannot access Dblue Admin.</p><Button pending={logout.isPending} onClick={() => logout.mutate()}>Sign out</Button></Panel></main>
      <ToastViewport />
    </>
  );
  const headerTitle = location.pathname.startsWith('/manage/audit')
    ? 'Audit history'
    : location.pathname.startsWith('/manage/access')
      ? 'Access'
      : 'Settings';
  return (
    <WorkspaceShell
      railLabel="Admin shortcuts"
      sidebarLabel="Administration"
      title={headerTitle}
      headerMeta={<TagChip>Admin</TagChip>}
      rail={
        <>
          <NavLink to="/manage/settings" title="Settings" aria-label="Settings" className={railItemClassName}>
            <SettingsIcon className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
          </NavLink>
          <NavLink to="/manage/audit" title="Audit history" aria-label="Audit history" className={railItemClassName}>
            <History className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
          </NavLink>
          <NavLink to="/manage/access" title="Access" aria-label="Access" className={railItemClassName}>
            <ShieldCheck className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
          </NavLink>
        </>
      }
      railFooter={
        <button
          type="button"
          title="Sign out"
          aria-label="Sign out"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
          className={railItemClassName}
        >
          <LogOut className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
        </button>
      }
      sidebarHeader={
        <span className="inline-flex min-w-0 items-center gap-2 text-[13.5px] font-semibold tracking-[-0.015em] text-text">
          <BrandMark />
          <span className="truncate">Dblue Admin</span>
        </span>
      }
      sidebar={
        <SidebarSection title="Administration">
          <NavLink to="/manage/settings" className={sidebarItemClassName}>
            <span className="inline-flex min-w-0 items-center gap-2.5">
              <SettingsIcon className="size-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <span className="truncate">Settings</span>
            </span>
          </NavLink>
          <NavLink to="/manage/audit" className={sidebarItemClassName}>
            <span className="inline-flex min-w-0 items-center gap-2.5">
              <History className="size-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <span className="truncate">Audit history</span>
            </span>
          </NavLink>
          <NavLink to="/manage/access" className={sidebarItemClassName}>
            <span className="inline-flex min-w-0 items-center gap-2.5">
              <ShieldCheck className="size-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <span className="truncate">Access</span>
            </span>
          </NavLink>
        </SidebarSection>
      }
      sidebarFooter={
        <ProfileCard
          name={identity.name}
          email={identity.email}
          avatarUrl={identity.avatarUrl}
          onEdit={() => setProfileOpen(true)}
        />
      }
    >
      <Routes>
        <Route path="/manage/settings" element={<Settings accountId={identity.id} />} />
        <Route path="/manage/audit" element={<AuditHistory accountId={identity.id} />} />
        <Route path="/manage/access" element={<Access accountId={identity.id} />} />
        <Route path="*" element={<Navigate to="/manage/settings" replace />} />
      </Routes>
      <ProfileDialog
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        name={identity.name}
        email={identity.email}
        avatarUrl={identity.avatarUrl}
        pending={updateProfile.isPending}
        onSave={payload => updateProfile.mutate(payload)}
        onError={message => toast.error(message)}
      />
      <ToastViewport />
    </WorkspaceShell>
  );
}

function redirectToGoogle(authorizationUrl: string) {
  const target = new URL(authorizationUrl);
  if (target.origin !== 'https://accounts.google.com') {
    throw new Error('Google sign-in redirect was rejected.');
  }
  window.location.assign(target.toString());
}

function authErrorMessage(search: string) {
  const code = new URLSearchParams(search).get('auth_error');
  if (!code || !Object.hasOwn(AUTH_ERROR_MESSAGES, code)) return '';
  return AUTH_ERROR_MESSAGES[code as AuthErrorCode];
}

function Identity({ setup }: { setup: boolean }) {
  const location = useLocation();
  const callbackError = authErrorMessage(location.search);
  const [setupFields, setSetupFields] = useState({ clientId: '', origins: window.location.origin });
  const lastCallbackError = useRef('');
  useEffect(() => {
    if (callbackError && lastCallbackError.current !== callbackError) {
      lastCallbackError.current = callbackError;
      toast.error(callbackError);
    }
  }, [callbackError]);
  const startLogin = useMutation({
    mutationFn: () => api<{ authorizationUrl: string }>('/auth/google/start', { method: 'POST', body: {} }),
    onSuccess: ({ authorizationUrl }) => redirectToGoogle(authorizationUrl),
    onError: (error: Error) => toast.error(error.message),
  });
  const startSetup = useMutation({
    mutationFn: (payload: { clientId: string; clientSecret: string; origins: string[]; setupToken: string }) =>
      api<{ authorizationUrl: string }>('/setup/start', { method: 'POST', body: payload }),
    onSuccess: ({ authorizationUrl }) => redirectToGoogle(authorizationUrl),
    onError: (error: Error) => {
      if (error instanceof ApiError && error.fieldErrors.length > 0) {
        const first = error.fieldErrors[0];
        const label = first.field === 'clientId' ? 'Google client ID' : first.field === 'clientSecret' ? 'Google client secret'
          : first.field === 'setupToken' ? 'One-time setup secret'
          : first.field.startsWith('origins') ? 'Allowed origins' : 'Setup request';
        toast.error(`${label}: ${first.message}`);
      } else {
        toast.error(error.message);
      }
    },
  });
  const configure = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    startSetup.reset();
    const id = String(fields.get('clientId')).trim().replace(/^GOOGLE_CLIENT_ID\s*=\s*/, '');
    const clientSecret = String(fields.get('clientSecret')).trim().replace(/^GOOGLE_CLIENT_SECRET\s*=\s*/, '');
    const inputOrigins = String(fields.get('origins')).trim();
    const origins = inputOrigins.split(',').map(value => value.trim().replace(/\/$/, '')).filter(Boolean);
    const setupToken = String(fields.get('setupToken')).trim().replace(/^INITIAL_ADMIN_SETUP_TOKEN\s*=\s*/, '');
    setSetupFields({ clientId: id, origins: inputOrigins });
    if (!/^[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(id)) {
      toast.error('Google client ID: enter the Web application client ID ending in .apps.googleusercontent.com.');
      return;
    }
    if (clientSecret.length < 10 || clientSecret.length > 512) {
      toast.error('Google client secret: enter the complete client secret from Google Cloud Console.');
      return;
    }
    if (!origins.includes(window.location.origin)) {
      toast.error('Allowed origins: include ' + window.location.origin + ' for this admin screen.');
      return;
    }
    if (setupToken.length < 32 || setupToken.length > 256) {
      toast.error('Enter the complete one-time setup secret stored in the database.');
      return;
    }
    startSetup.mutate({ clientId: id, clientSecret, origins, setupToken });
  };
  return <>
    {setup ? <form className="grid gap-4" onSubmit={configure}>
      <InputField label="Google client ID" placeholder="Enter your Google OAuth client ID" required name="clientId" value={setupFields.clientId}
        onChange={event => setSetupFields(previous => ({ ...previous, clientId: event.target.value }))} />
      <InputField label="Google client secret" placeholder="Enter your Google OAuth client secret" required type="password" name="clientSecret" autoComplete="off" />
      <InputField label="Allowed origins, separated by commas" placeholder="http://localhost:5174, http://localhost:5173" required name="origins" value={setupFields.origins}
        onChange={event => setSetupFields(previous => ({ ...previous, origins: event.target.value }))} />
      <InputField label="One-time setup secret" placeholder="Enter your setup secret" required type="password" name="setupToken" autoComplete="off" />
      <Button type="submit" pending={startSetup.isPending}>Continue to Google</Button>
    </form> : <GoogleButton pending={startLogin.isPending} onClick={() => startLogin.mutate()} />}
  </>;
}

function VersionBadge({ revision }: { revision: number }) {
  return (
    <Badge
      variant="secondary"
      className="h-[18px] rounded-[5px] border border-border bg-muted px-1.5 py-0 text-[10.5px]/4 font-medium text-text-muted tabular-nums"
    >
      v{revision}
    </Badge>
  );
}

const WIDE_SETTING_KEYS = new Set<string>([SETTING_KEYS.GOOGLE_CLIENT_ID, SETTING_KEYS.APPROVED_ORIGINS]);

function Settings({ accountId }: { accountId: string }) {
  const cache = useQueryClient();
  const settingsKey = [QUERY_KEYS.SETTINGS, accountId];
  const secretsKey = [QUERY_KEYS.SECRETS, accountId];
  const settings = useQuery({ queryKey: settingsKey, queryFn: ({ signal }) => api<Setting[]>('/admin/settings', { signal }) });
  const secrets = useQuery({ queryKey: secretsKey, queryFn: ({ signal }) => api<SecretMeta[]>('/admin/secrets', { signal }) });
  const jobStatus = useQuery({
    queryKey: ['scheduled-job-status', accountId],
    queryFn: ({ signal }) => api<ScheduledJobStatus>('/admin/scheduled-jobs/status', { signal }),
    refetchInterval: 30_000,
  });

  const [settingDrafts, setSettingDrafts] = useState<Record<string, { value: unknown; revision: number }>>({});
  const [secretDrafts, setSecretDrafts] = useState<Record<string, { value: string; revision: number }>>({});
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  const dirtySettingKeys = Object.keys(settingDrafts);
  const dirtySecretKeys = Object.keys(secretDrafts).filter(key => secretDrafts[key].value.trim().length > 0);
  const hasChanges = dirtySettingKeys.length > 0 || dirtySecretKeys.length > 0;
  const totalChanges = dirtySettingKeys.length + dirtySecretKeys.length;

  const hasConflict = Boolean(
    settings.data?.some(item => settingDrafts[item.key] && settingDrafts[item.key].revision !== item.revision)
    || secrets.data?.some(item => secretDrafts[item.key] && secretDrafts[item.key].revision !== item.revision),
  );

  const lastSettingsError = useRef<Error | null>(null);
  const lastSecretsError = useRef<Error | null>(null);
  const lastConflictRef = useRef(false);
  const { refetch: refetchSettings } = settings;
  const { refetch: refetchSecrets } = secrets;

  useEffect(() => {
    if (settings.error && lastSettingsError.current !== settings.error) {
      lastSettingsError.current = settings.error;
      toast.error(settings.error.message, { action: { label: 'Retry', onClick: () => void refetchSettings() } });
    } else if (!settings.error) lastSettingsError.current = null;
  }, [refetchSettings, settings.error]);

  useEffect(() => {
    if (secrets.error && lastSecretsError.current !== secrets.error) {
      lastSecretsError.current = secrets.error;
      toast.error(secrets.error.message, { action: { label: 'Retry', onClick: () => void refetchSecrets() } });
    } else if (!secrets.error) lastSecretsError.current = null;
  }, [refetchSecrets, secrets.error]);

  useEffect(() => {
    if (hasConflict && !lastConflictRef.current) {
      lastConflictRef.current = true;
      toast.warning('One or more fields changed. Discard draft to reload latest values.');
    } else if (!hasConflict) {
      lastConflictRef.current = false;
    }
  }, [hasConflict]);

  const saveAll = useMutation({
    mutationFn: async () => {
      for (const key of dirtySettingKeys) {
        const draft = settingDrafts[key];
        await api('/admin/settings/' + key, { method: 'PATCH', body: { value: draft.value, revision: draft.revision } });
      }
      for (const key of dirtySecretKeys) {
        const draft = secretDrafts[key];
        await api('/admin/secrets/' + key, { method: 'PUT', body: { value: draft.value, revision: draft.revision } });
      }
    },
    onSuccess: async () => {
      setConfirmSaveOpen(false);
      setSettingDrafts({});
      setSecretDrafts({});
      toast.success(totalChanges === 1 ? '1 change saved' : `${totalChanges} changes saved`);
      await Promise.all([
        cache.invalidateQueries({ queryKey: settingsKey }),
        cache.invalidateQueries({ queryKey: secretsKey }),
        cache.invalidateQueries({ queryKey: [QUERY_KEYS.AUDIT, accountId] }),
      ]);
    },
    onError: (error: Error) => {
      setConfirmSaveOpen(false);
      toast.error(error.message);
    },
  });

  const discardAll = () => {
    setSettingDrafts({});
    setSecretDrafts({});
    setConfirmSaveOpen(false);
    saveAll.reset();
    toast.info('Draft discarded');
  };

  const groups = [...new Set(settings.data?.map(value => value.category) ?? [])];

  return (
    <form
      className="grid gap-5"
      onSubmit={event => {
        event.preventDefault();
        if (hasChanges && !hasConflict) setConfirmSaveOpen(true);
      }}
    >
      <div className="grid gap-1">
        <h1>Settings</h1>
        <p className="text-text-muted">Manage how the workspace runs. Updates are recorded in audit history.</p>
      </div>

      {settings.isPending && <Skeleton label="Loading settings" />}
      {settings.error && (
        <Button variant="secondary" className="justify-self-start" onClick={() => void refetchSettings()}>Retry loading settings</Button>
      )}

      {groups.map(category => {
        const items = settings.data?.filter(item => item.category === category) ?? [];
        return (
          <Panel key={category} title={category} refreshing={settings.isFetching}>
            <div className="grid grid-cols-1 gap-x-5 gap-y-4 border-t border-border pt-4 md:grid-cols-2">
              {items.map(item => (
                <SettingField
                  key={item.key}
                  item={item}
                  draft={settingDrafts[item.key]}
                  onChange={nextValue => {
                    if (saveAll.error) saveAll.reset();
                    setSettingDrafts(previous => ({
                      ...previous,
                      [item.key]: {
                        value: nextValue,
                        revision: previous[item.key]?.revision ?? item.revision,
                      },
                    }));
                  }}
                />
              ))}
            </div>
          </Panel>
        );
      })}

      <Panel title="Job and delivery history" refreshing={Boolean(jobStatus.data && jobStatus.isFetching)}>
        {jobStatus.isPending && <Skeleton label="Loading job status" rows={2} />}
        {jobStatus.isError && <Button variant="secondary" onClick={() => void jobStatus.refetch()}>Retry job status</Button>}
        {jobStatus.data && (
          <div className="grid gap-2 text-sm">
            <p>Requested schedule {jobStatus.data.requestedTime} {jobStatus.data.timeZone} · {jobStatus.data.enabled ? 'Enabled' : 'Paused'}</p>
            <p>{jobStatus.data.lastRun ? `Last run ${jobStatus.data.lastRun.date} · ${jobStatus.data.lastRun.status}` : 'No trigger has run yet.'}</p>
            {jobStatus.data.deliveries.length > 0 && <ul className="grid gap-1">
              {jobStatus.data.deliveries.map(item => <li key={item.channel + item.status}>{item.channel} · {item.status} · {item.count}</li>)}
            </ul>}
          </div>
        )}
      </Panel>

      <Panel title="Provider credentials" refreshing={Boolean(secrets.data && secrets.isFetching)}>
        <p className="text-[13px] text-text-muted">Stored in PostgreSQL and never returned after saving. Enter a new value to set or rotate a credential.</p>
        {secrets.isPending && <Skeleton rows={2} label="Loading credentials" />}
        {secrets.error && (
          <Button variant="secondary" className="justify-self-start" onClick={() => void refetchSecrets()}>Retry loading credentials</Button>
        )}
        {secrets.data && (
          <div className="grid grid-cols-1 gap-x-5 gap-y-4 border-t border-border pt-4 md:grid-cols-2">
            {secrets.data.map(item => {
              const draft = secretDrafts[item.key];
              const conflict = Boolean(draft && draft.revision !== item.revision);
              return (
                <div key={item.key} className="grid gap-1.5">
                  <InputField
                    label={
                      <>
                        <span>{item.label}</span>
                        <VersionBadge revision={item.revision} />
                        <Badge
                          variant="secondary"
                          className="ml-auto h-[18px] rounded-[5px] border border-border bg-muted px-1.5 py-0 text-[10.5px]/4 font-medium text-text-secondary"
                        >
                          {item.configured ? 'Configured' : 'Not set'}
                        </Badge>
                      </>
                    }
                    type="password"
                    autoComplete="new-password"
                    showReveal={!item.writeOnly}
                    placeholder={item.configured ? 'Enter new value to rotate' : 'Enter credential value'}
                    value={draft?.value ?? ''}
                    onChange={event => {
                      const val = event.target.value;
                      if (saveAll.error) saveAll.reset();
                      setSecretDrafts(previous => {
                        if (!val) {
                          const next = { ...previous };
                          delete next[item.key];
                          return next;
                        }
                        return {
                          ...previous,
                          [item.key]: {
                            value: val,
                            revision: previous[item.key]?.revision ?? item.revision,
                          },
                        };
                      });
                    }}
                  />
                  {conflict && (
                    <p className="text-[12px] text-text-muted">Updated to v{item.revision}. Discard draft to reload.</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      <div className="flex flex-wrap items-center justify-end gap-2 scroll-mb-24 border-t border-border pt-4 pb-16 sm:pb-0">
        {hasChanges && (
          <Button variant="ghost" disabled={saveAll.isPending} onClick={discardAll}>Discard draft</Button>
        )}
        <Button type="submit" disabled={!hasChanges || hasConflict} pending={saveAll.isPending}>
          Save changes
        </Button>
      </div>

      <ConfirmDialog
        open={confirmSaveOpen}
        onClose={() => setConfirmSaveOpen(false)}
        onConfirm={() => saveAll.mutate()}
        title="Save configuration changes?"
        description={
          <>Apply <strong>{totalChanges} {totalChanges === 1 ? 'pending change' : 'pending changes'}</strong> to workspace settings and credentials? This update will be recorded in audit history.</>
        }
        confirmLabel="Save changes"
        pending={saveAll.isPending}
      />
    </form>
  );
}

function SettingField({
  item,
  draft,
  onChange,
}: {
  item: Setting;
  draft?: { value: unknown; revision: number };
  onChange: (value: unknown) => void;
}) {
  const fieldId = useId();
  const value = draft?.value ?? item.value;
  const canEdit = item.key !== SETTING_KEYS.GOOGLE_CLIENT_ID;
  const wide = WIDE_SETTING_KEYS.has(item.key) || typeof value === 'boolean';
  const conflict = Boolean(draft && draft.revision !== item.revision);

  if (typeof value === 'boolean') {
    return (
      <div className="grid gap-1.5 md:col-span-2">
        <div className="flex h-10 items-center gap-3 rounded-[9px] border border-input-border bg-surface px-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <Checkbox id={fieldId} checked={value} onCheckedChange={checked => onChange(checked === true)} />
          <Label htmlFor={fieldId} className="flex flex-1 cursor-pointer items-center gap-1.5 text-[13px]/4 font-medium text-[#18181b]">
            <span>{item.label}</span>
            <VersionBadge revision={item.revision} />
          </Label>
        </div>
        {conflict && <p className="text-[12px] text-danger-fg">Updated to v{item.revision}. Discard draft to reload.</p>}
      </div>
    );
  }

  return (
    <div className={wide ? 'grid gap-1.5 md:col-span-2' : 'grid gap-1.5'}>
      <InputField
        label={
          <>
            <span>{item.label}</span>
            <VersionBadge revision={item.revision} />
          </>
        }
        value={Array.isArray(value) ? value.join(', ') : typeof value === 'number' || typeof value === 'string' ? value : ''}
        type={typeof item.value === 'number' ? 'number' : 'text'}
        readOnly={!canEdit}
        onChange={event => onChange(
          Array.isArray(item.value)
            ? event.target.value.split(',').map(part => part.trim())
            : typeof item.value === 'number'
              ? event.currentTarget.valueAsNumber
              : event.target.value,
        )}
      />
      {conflict && <p className="text-[12px] text-danger-fg">Updated to v{item.revision}. Discard draft to reload.</p>}
    </div>
  );
}

function formatAuditTime(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayKey(date) === dayKey(now)) return `Today, ${time}`;
  if (dayKey(date) === dayKey(yesterday)) return `Yesterday, ${time}`;
  const day = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  return `${day} at ${time}`;
}

function formatAuditEvent(item: Audit) {
  switch (item.action) {
    case 'setting.update':
      return { verb: 'Updated setting', subject: item.target };
    case 'secret.update':
      return { verb: 'Updated credential', subject: item.target };
    case 'account.admit':
      return { verb: 'Admitted account', subject: item.target };
    case 'setup.complete':
      return { verb: 'Completed initial setup', subject: '' };
    default:
      return { verb: item.action, subject: item.target };
  }
}

function actorInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function AuditHistory({ accountId }: { accountId: string }) {
  const cache = useQueryClient();
  const sentinel = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<Audit>();
  const history = useInfiniteQuery({
    queryKey: [QUERY_KEYS.AUDIT, accountId], initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => api<Page<Audit>>('/admin/audit' + (pageParam ? '?cursor=' + encodeURIComponent(pageParam) : ''), { signal }),
    getNextPageParam: page => page.nextCursor ?? undefined,
  });
  const { fetchNextPage, isFetching, hasNextPage, isFetchNextPageError, refetch: refetchHistory } = history;
  const lastHistoryError = useRef<Error | null>(null);
  useEffect(() => {
    if (history.error && lastHistoryError.current !== history.error) {
      lastHistoryError.current = history.error;
      toast.error(history.error.message, {
        action: {
          label: 'Retry',
          onClick: () => {
            if (isFetchNextPageError) void fetchNextPage();
            else void refetchHistory();
          },
        },
      });
    } else if (!history.error) lastHistoryError.current = null;
  }, [fetchNextPage, history.error, isFetchNextPageError, refetchHistory]);
  useEffect(() => {
    if (!sentinel.current || !hasNextPage || isFetching || isFetchNextPageError || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) void fetchNextPage({ cancelRefetch: false }); });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [fetchNextPage, isFetching, hasNextPage, isFetchNextPageError]);
  const restore = useMutation({
    mutationFn: async (audit: Audit) => {
      const settings = await api<Setting[]>('/admin/settings');
      const setting = settings.find(item => item.key === audit.target);
      if (!setting) throw new Error('Setting no longer exists.');
      return api('/admin/settings/' + setting.key, { method: 'PATCH', body: { revision: setting.revision, value: audit.details.previous } });
    },
    onSuccess: async (_, audit) => {
      setSelected(undefined);
      toast.success(`Restored ${audit.target}`);
      await Promise.all([refetchHistory(), cache.invalidateQueries({ queryKey: [QUERY_KEYS.SETTINGS, accountId] })]);
    },
    onError: (error: Error) => {
      setSelected(undefined);
      toast.error(error.message);
    },
  });
  const items = history.data?.pages.flatMap(page => page.items) ?? [];
  return (
    <>
      <div className="grid gap-1">
        <h1>Audit history</h1>
        <p className="text-text-muted">Recent configuration, credential, and access events.</p>
      </div>
      <Panel title="Recent changes" refreshing={Boolean(history.data && isFetching && !history.isFetchingNextPage)}>
        {history.isPending && <Skeleton />}
        {history.error && (
          <Button variant="secondary" className="justify-self-start" onClick={() => { if (isFetchNextPageError) void fetchNextPage(); else void refetchHistory(); }}>Retry</Button>
        )}
        {history.isSuccess && !items.length && <p className="text-text-muted">No changes recorded yet.</p>}
        {items.length > 0 && (
          <ul className="-mx-5 list-none divide-y divide-border border-t border-border">
            {items.map(item => {
              const event = formatAuditEvent(item);
              return (
                <li
                  key={item.id}
                  className="grid grid-cols-1 items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-[#fafafb] md:min-h-[56px] md:grid-cols-[minmax(160px,0.85fr)_minmax(280px,2fr)_minmax(150px,0.95fr)_minmax(120px,0.8fr)_auto]"
                >
                  <span className="text-[13px] whitespace-nowrap text-text-muted tabular-nums">
                    {formatAuditTime(item.at)}
                  </span>
                  <span className="min-w-0 truncate text-[13.5px] text-text-secondary">
                    {event.verb}
                    {event.subject && (
                      <>
                        {' '}
                        <span className="font-medium text-text">{event.subject}</span>
                      </>
                    )}
                  </span>
                  <span className="inline-flex min-w-0 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="inline-grid size-7 shrink-0 place-items-center rounded-full border border-border bg-muted text-[11px] font-semibold text-text"
                    >
                      {actorInitials(item.actor)}
                    </span>
                    <span className="truncate text-[13px] font-medium text-text">{item.actor}</span>
                  </span>
                  <span className="truncate font-mono text-[12px] text-text-muted">
                    {item.action}
                  </span>
                  <div className="flex justify-start md:justify-end">
                    {item.action === 'setting.update' ? (
                      <Button
                        variant="secondary"
                        className="h-8 min-h-8 rounded-[7px] px-2.5 py-1 text-[12.5px]"
                        onClick={() => { setSelected(item); restore.reset(); }}
                      >
                        Review restore
                      </Button>
                    ) : (
                      <span className="hidden md:inline-block md:w-[112px]" aria-hidden="true" />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {history.isFetchingNextPage && <Skeleton rows={2} label="Loading audit entries" />}
        {hasNextPage && <><div ref={sentinel} /><Button variant="ghost" disabled={isFetching} onClick={() => void fetchNextPage()}>Load more</Button></>}
      </Panel>
      <ConfirmDialog
        open={selected !== undefined}
        onClose={() => setSelected(undefined)}
        onConfirm={() => { if (selected) restore.mutate(selected); }}
        title="Restore previous setting?"
        description={selected ? <>Restore <strong>{selected.target}</strong> to <code className="font-mono text-[12.5px]">{JSON.stringify(selected.details.previous)}</code>?</> : ''}
        confirmLabel="Restore setting"
        pending={restore.isPending}
      />
    </>
  );
}

function Access({ accountId }: { accountId: string }) {
  const cache = useQueryClient();
  const key = [QUERY_KEYS.ACCOUNTS, accountId];
  const accounts = useQuery({ queryKey: key, queryFn: ({ signal }) => api<AdminAccount[]>('/admin/accounts', { signal }) });
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [confirmInviteEmail, setConfirmInviteEmail] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const lastAccountsError = useRef<Error | null>(null);
  const { refetch: refetchAccounts } = accounts;
  useEffect(() => {
    if (accounts.error && lastAccountsError.current !== accounts.error) {
      lastAccountsError.current = accounts.error;
      toast.error(accounts.error.message, { action: { label: 'Retry', onClick: () => void refetchAccounts() } });
    } else if (!accounts.error) lastAccountsError.current = null;
  }, [accounts.error, refetchAccounts]);

  const invite = useMutation({
    mutationFn: (targetEmail: string) => api('/admin/accounts', { method: 'POST', body: { email: targetEmail } }),
    onSuccess: async (_, targetEmail) => {
      setConfirmInviteEmail(null);
      setEmail('');
      toast.success(`${targetEmail} admitted`);
      await Promise.all([
        cache.invalidateQueries({ queryKey: key }),
        cache.invalidateQueries({ queryKey: [QUERY_KEYS.AUDIT, accountId] }),
      ]);
    },
    onError: (error: Error) => {
      setConfirmInviteEmail(null);
      toast.error(error.message);
    },
  });

  const openModal = () => {
    setEmail('');
    setConfirmInviteEmail(null);
    setCopied(false);
    invite.reset();
    setOpen(true);
  };

  const closeModal = () => {
    if (invite.isPending) return;
    setOpen(false);
    setConfirmInviteEmail(null);
    invite.reset();
  };

  const shareUrl = window.location.origin;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success('Workspace link copied');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      toast.error('Could not copy workspace link.');
    }
  };

  const items = accounts.data ?? [];
  const peopleLabel = items.length === 1 ? '1 person has access' : `${items.length} people have access`;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h1>Access</h1>
          <p className="text-text-muted">Manage Google accounts admitted to this workspace.</p>
        </div>
        <Button onClick={openModal}>
          <Plus className="size-4" aria-hidden="true" />
          Add access
        </Button>
      </div>

      <Panel title="People with access" refreshing={Boolean(accounts.data && accounts.isFetching)}>
        {accounts.isPending && <Skeleton rows={3} label="Loading accounts" />}
        {accounts.error && (
          <Button variant="secondary" className="justify-self-start" onClick={() => void refetchAccounts()}>Retry</Button>
        )}
        {accounts.isSuccess && items.length === 0 && <p className="text-text-muted">No accounts have access yet.</p>}
        {items.length > 0 && (
          <ul className="-mx-5 list-none divide-y divide-border border-t border-border">
            {items.map(account => (
              <li
                key={account.id}
                className="grid grid-cols-1 items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-[#fafafb] md:min-h-[56px] md:grid-cols-[minmax(200px,1.4fr)_minmax(200px,1.4fr)_auto]"
              >
                <span className="inline-flex min-w-0 items-center gap-2.5">
                  <Avatar src={account.avatarUrl} name={account.name || account.email} size="sm" />
                  <span className="truncate text-[13px] font-medium text-text">{account.name}</span>
                </span>
                <span className="truncate text-[13px] text-text-muted">{account.email}</span>
                <div className="flex flex-wrap items-center gap-1.5 md:justify-end">
                  <Badge
                    variant="secondary"
                    className="h-[22px] rounded-[6px] border border-border bg-muted px-2 py-0 text-[11px]/4 font-medium text-text-secondary"
                  >
                    {account.admin ? 'Admin' : 'Member'}
                  </Badge>
                  <Badge
                    variant="secondary"
                    className={
                      account.enabled && account.linked
                        ? 'h-[22px] rounded-[6px] border border-border bg-surface px-2 py-0 text-[11px]/4 font-medium text-text'
                        : 'h-[22px] rounded-[6px] border border-border bg-muted px-2 py-0 text-[11px]/4 font-medium text-text-muted'
                    }
                  >
                    {!account.enabled ? 'Disabled' : account.linked ? 'Active' : 'Invited'}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Dialog
        open={open}
        onClose={closeModal}
        title="Dblue Workspace"
        description="Manage access & invite members."
      >
        <form
          className="grid gap-2"
          onSubmit={event => {
            event.preventDefault();
            const target = email.trim().toLowerCase();
            if (!target) {
              toast.error('Enter a Google account email.');
              return;
            }
            setConfirmInviteEmail(target);
          }}
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 min-w-0 flex-1 items-center rounded-[9px] border border-input-border bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.02)] focus-within:border-border-strong focus-within:ring-2 focus-within:ring-text/10">
              <label htmlFor="invite-email-input" className="sr-only">Google account email</label>
              <input
                id="invite-email-input"
                type="email"
                autoFocus
                required
                placeholder="Email address"
                value={email}
                onChange={event => setEmail(event.target.value)}
                className="h-full min-w-0 flex-1 bg-transparent px-3 text-[13.5px] text-text outline-none placeholder:text-placeholder"
              />
              <span className="h-5 w-px shrink-0 bg-border" aria-hidden="true" />
              <span className="shrink-0 px-3 text-[13px] font-medium text-text-secondary select-none">
                Member
              </span>
            </div>
            <Button type="submit" pending={invite.isPending} className="shrink-0 px-4">
              Invite
            </Button>
          </div>
        </form>

        <div className="grid gap-2.5">
          <div className="grid gap-0.5">
            <h3 className="text-[13.5px]/5 font-semibold text-text">General access</h3>
            <p className="text-[12.5px]/4 text-text-muted">Set the default access policy for this workspace</p>
          </div>
          <div className="divide-y divide-border overflow-hidden rounded-[12px] border border-border">
            <div className="flex items-center gap-3 bg-shell-bg px-3.5 py-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-[8px] border border-border bg-surface text-text">
                <Users className="size-4" strokeWidth={1.6} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[13px]/4 font-medium text-text">Only invited people</div>
                <div className="text-[12px]/4 text-text-muted">{peopleLabel}</div>
              </div>
              <span
                aria-hidden="true"
                className="grid size-4 shrink-0 place-items-center rounded-full border-[1.75px] border-primary"
              >
                <span className="size-2 rounded-full bg-primary" />
              </span>
            </div>
            <div className="flex items-center gap-3 bg-surface px-3.5 py-3 opacity-80">
              <span className="grid size-8 shrink-0 place-items-center rounded-[8px] border border-border bg-muted text-text-muted">
                <Link2 className="size-4" strokeWidth={1.6} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[13px]/4 font-medium text-text">Anyone with the link</div>
                <div className="text-[12px]/4 text-text-muted">Link access is off</div>
              </div>
              <span
                aria-hidden="true"
                className="size-4 shrink-0 rounded-full border border-border-strong"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13.5px]/5 font-semibold text-text">People with access</h3>
            <span className="inline-grid h-6 min-w-6 place-items-center rounded-full border border-border bg-muted px-1.5 text-[12px]/4 font-medium text-text-secondary tabular-nums">
              {items.length}
            </span>
          </div>
          {accounts.isPending ? (
            <Skeleton rows={2} label="Loading accounts" />
          ) : (
            <ul className="max-h-[216px] list-none divide-y divide-border overflow-y-auto">
              {items.map(account => (
                <li key={account.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="inline-flex min-w-0 items-center gap-2.5">
                    <Avatar src={account.avatarUrl} name={account.name || account.email} size="lg" />
                    <span className="grid min-w-0">
                      <span className="truncate text-[13.5px]/5 font-medium text-text">{account.name}</span>
                      <span className="truncate text-[12px]/4 text-text-muted">{account.email}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-[13px]/4 font-medium text-text">
                    {account.admin ? 'Admin' : account.linked ? 'Member' : 'Invited'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
          <span className="truncate text-[13px] text-text-muted">{shareUrl}</span>
          <Button
            variant="secondary"
            className="h-9 min-h-9 shrink-0 gap-1.5 rounded-[9px] border-border bg-muted px-3 py-1.5 text-[13px] font-medium text-text shadow-none hover:bg-hover"
            onClick={() => void copyLink()}
          >
            {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Link2 className="size-3.5" aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy link'}
          </Button>
        </div>
      </Dialog>

      <ConfirmDialog
        open={confirmInviteEmail !== null}
        onClose={() => setConfirmInviteEmail(null)}
        onConfirm={() => { if (confirmInviteEmail) invite.mutate(confirmInviteEmail); }}
        title="Grant workspace access?"
        description={<>Admit <strong>{confirmInviteEmail}</strong> as a Member of this workspace?</>}
        confirmLabel="Invite"
        pending={invite.isPending}
      />
    </>
  );
}
