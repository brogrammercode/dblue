import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, type Account, type Audit, type Bootstrap, type Page, type SecretMeta, type Setting } from '@dblue/api-client';
import { AUTH_ERROR_MESSAGES, type AuthErrorCode, QUERY_KEYS, SETTING_KEYS } from '@dblue/constants';
import { Alert, AuthLayout, Badge, Button, Checkbox, GoogleButton, InputField, Item, Label, Panel, Skeleton } from '@dblue/ui';

export function Admin() {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const session = useQuery({ queryKey: [QUERY_KEYS.SESSION], queryFn: ({ signal }) => api<Account>('/me', { signal }) });
  const bootstrap = useQuery({ queryKey: [QUERY_KEYS.BOOTSTRAP], enabled: !session.data?.admin, queryFn: ({ signal }) => api<Bootstrap>('/bootstrap', { signal }) });
  const logout = useMutation({
    mutationFn: () => api('/auth/logout', { method: 'POST' }),
    onSuccess: async () => { await cache.cancelQueries(); cache.clear(); navigate('/sign-in'); },
  });
  if (session.isPending) return <AuthLayout brand="Dblue Admin" title="Sign in to Admin">
    <Skeleton label="Checking your session" rows={2} />
  </AuthLayout>;
  if (session.error && (!(session.error instanceof ApiError) || session.error.status !== 401)) {
    return <AuthLayout brand="Dblue Admin" title="Sign in to Admin">
      <Alert>{session.error.message}<Button variant="secondary" onClick={() => void session.refetch()}>Retry</Button></Alert>
    </AuthLayout>;
  }
  if (!session.data || session.error) {
    if (location.pathname !== '/sign-in') return <Navigate to="/sign-in" replace />;
    const setup = Boolean(bootstrap.data?.setupAvailable);
    return <AuthLayout
      brand="Dblue Admin"
      title={setup ? 'Set up the first administrator' : 'Sign in to Admin'}
      description={setup ? 'Enter the workspace settings, then confirm the administrator’s Google account.' : 'Use the Google account approved for administration.'}
      footer={<span>{setup ? 'First-time setup closes automatically after completion.' : 'Admin access is restricted to approved accounts.'}</span>}
    >
      {bootstrap.isPending && <Skeleton label="Loading sign-in" rows={2} />}
      {bootstrap.error && <Alert>{bootstrap.error.message}<Button variant="secondary" onClick={() => void bootstrap.refetch()}>Retry</Button></Alert>}
      {bootstrap.data && !bootstrap.error && <Identity setup={setup} />}
    </AuthLayout>;
  }
  const identity = session.data;
  if (!identity.admin) return <main className="mx-auto w-full max-w-[1248px] px-4 py-5 md:p-8"><Panel title="Access denied"><p>This account cannot access Dblue Admin.</p><Button pending={logout.isPending} onClick={() => logout.mutate()}>Sign out</Button>{logout.error && <Alert>{logout.error.message}</Alert>}</Panel></main>;
  return <div className="grid min-h-screen grid-cols-1 md:grid-cols-[192px_minmax(0,1fr)]">
    <nav aria-label="Administration" className="flex flex-wrap gap-2 bg-rail p-2 md:grid md:content-start md:p-4 [&_a[aria-current]]:bg-selected">
      <Button asChild variant="ghost" className="justify-start"><NavLink to="/manage/settings">Settings</NavLink></Button>
      <Button asChild variant="ghost" className="justify-start"><NavLink to="/manage/audit">Audit history</NavLink></Button>
      <Button asChild variant="ghost" className="justify-start"><NavLink to="/manage/access">Access</NavLink></Button>
    </nav>
    <div>
      <header className="flex min-h-14 items-center justify-between gap-3 border-b border-border bg-surface px-6 py-2"><strong>Dblue Admin</strong><div className="flex flex-wrap items-center gap-2"><span className="text-text-muted">{window.location.hostname}</span><Button variant="secondary" pending={logout.isPending} onClick={() => logout.mutate()}>Sign out</Button></div></header>
      <main className="mx-auto grid w-full max-w-[1248px] gap-4 px-4 py-5 md:p-8">
        {logout.error && <Alert>{logout.error.message}</Alert>}
        <Routes>
          <Route path="/manage/settings" element={<Settings accountId={identity.id} />} />
          <Route path="/manage/audit" element={<AuditHistory accountId={identity.id} />} />
          <Route path="/manage/access" element={<Access />} />
          <Route path="*" element={<Navigate to="/manage/settings" replace />} />
        </Routes>
      </main>
    </div>
  </div>;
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
  const [formError, setFormError] = useState('');
  const startLogin = useMutation({
    mutationFn: () => api<{ authorizationUrl: string }>('/auth/google/start', { method: 'POST', body: {} }),
    onSuccess: ({ authorizationUrl }) => redirectToGoogle(authorizationUrl),
  });
  const startSetup = useMutation({
    mutationFn: (payload: { clientId: string; clientSecret: string; origins: string[]; setupToken: string }) =>
      api<{ authorizationUrl: string }>('/setup/start', { method: 'POST', body: payload }),
    onSuccess: ({ authorizationUrl }) => redirectToGoogle(authorizationUrl),
  });
  const pending = startLogin.isPending || startSetup.isPending;
  const activeError = startSetup.error ?? startLogin.error;
  const configure = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    startSetup.reset();
    setFormError('');
    const id = String(fields.get('clientId')).trim().replace(/^GOOGLE_CLIENT_ID\s*=\s*/, '');
    const clientSecret = String(fields.get('clientSecret')).trim().replace(/^GOOGLE_CLIENT_SECRET\s*=\s*/, '');
    const inputOrigins = String(fields.get('origins')).trim();
    const origins = inputOrigins.split(',').map(value => value.trim().replace(/\/$/, '')).filter(Boolean);
    const setupToken = String(fields.get('setupToken')).trim().replace(/^INITIAL_ADMIN_SETUP_TOKEN\s*=\s*/, '');
    setSetupFields({ clientId: id, origins: inputOrigins });
    if (!/^[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(id)) {
      setFormError('Google client ID: enter the Web application client ID ending in .apps.googleusercontent.com.');
      return;
    }
    if (clientSecret.length < 10 || clientSecret.length > 512) {
      setFormError('Google client secret: enter the complete client secret from Google Cloud Console.');
      return;
    }
    if (!origins.includes(window.location.origin)) {
      setFormError('Allowed origins: include ' + window.location.origin + ' for this admin screen.');
      return;
    }
    if (setupToken.length < 32 || setupToken.length > 256) {
      setFormError('Enter the complete one-time setup secret stored in the database.');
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
    {formError && <Alert>{formError}</Alert>}
    {(activeError || (!pending && callbackError)) && <Alert>
      {activeError?.message ?? callbackError}
      {activeError instanceof ApiError && activeError.fieldErrors.length > 0 && <ul className="list-disc pl-5">
        {activeError.fieldErrors.map(({ field, message }) => {
          const label = field === 'clientId' ? 'Google client ID' : field === 'clientSecret' ? 'Google client secret'
            : field === 'setupToken' ? 'One-time setup secret'
            : field.startsWith('origins') ? 'Allowed origins' : 'Setup request';
          return <li key={field + message}>{label}: {message}</li>;
        })}
      </ul>}
    </Alert>}
  </>;
}

function Settings({ accountId }: { accountId: string }) {
  const cache = useQueryClient();
  const key = [QUERY_KEYS.SETTINGS, accountId];
  const settings = useQuery({ queryKey: key, queryFn: ({ signal }) => api<Setting[]>('/admin/settings', { signal }) });
  const groups = [...new Set(settings.data?.map(value => value.category) ?? [])];
  return <><div><h1>Settings</h1><p className="text-text-muted">Manage how the workspace runs. Updates are recorded in audit history.</p></div>
    {settings.isPending && <Skeleton label="Loading settings" />}
    {settings.error && <Alert>{settings.error.message} <Button variant="secondary" onClick={() => void settings.refetch()}>Retry</Button></Alert>}
    {groups.map(category => <Panel key={category} title={category} refreshing={settings.isFetching}>
      {settings.data?.filter(item => item.category === category).map(item => <SettingEditor key={item.key} item={item} onSave={async (value, revision) => {
        await api('/admin/settings/' + item.key, { method: 'PATCH', body: { value, revision } });
        await Promise.all([cache.invalidateQueries({ queryKey: key }), cache.invalidateQueries({ queryKey: [QUERY_KEYS.AUDIT, accountId] })]);
      }} />)}
    </Panel>)}
    <SecretsPanel accountId={accountId} />
  </>;
}

function SecretsPanel({ accountId }: { accountId: string }) {
  const cache = useQueryClient();
  const key = [QUERY_KEYS.SECRETS, accountId];
  const secrets = useQuery({ queryKey: key, queryFn: ({ signal }) => api<SecretMeta[]>('/admin/secrets', { signal }) });
  return <Panel title="Provider credentials" refreshing={Boolean(secrets.data && secrets.isFetching)}>
    <p className="text-text-muted">Stored in PostgreSQL and never returned after saving. Enter a new value to set or rotate a credential.</p>
    {secrets.isPending && <Skeleton rows={2} label="Loading credentials" />}
    {secrets.error && <Alert>{secrets.error.message} <Button variant="secondary" onClick={() => void secrets.refetch()}>Retry</Button></Alert>}
    {secrets.data?.map(item => <SecretEditor key={item.key} item={item} onSave={async (value, revision) => {
      await api('/admin/secrets/' + item.key, { method: 'PUT', body: { value, revision } });
      await Promise.all([cache.invalidateQueries({ queryKey: key }), cache.invalidateQueries({ queryKey: [QUERY_KEYS.AUDIT, accountId] })]);
    }} />)}
  </Panel>;
}

function SecretEditor({ item, onSave }: { item: SecretMeta; onSave: (value: string, revision: number) => Promise<void> }) {
  const [draft, setDraft] = useState('');
  const [revision, setRevision] = useState(item.revision);
  useEffect(() => { if (!draft) setRevision(item.revision); }, [draft, item.revision]);
  const write = useMutation({
    mutationFn: () => onSave(draft, revision),
    onSuccess: () => setDraft(''),
  });
  return <form className="grid max-w-[640px] gap-4 border-t border-border py-3" onSubmit={event => { event.preventDefault(); write.mutate(); }}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-[13px] font-medium text-text">{item.label}</span>
      <Badge variant="secondary">{item.configured ? 'Configured' : 'Not configured'}</Badge>
    </div>
    <InputField
      label={'New value for ' + item.label}
      type="password"
      autoComplete="new-password"
      placeholder={item.configured ? 'Enter a new value to rotate' : 'Enter credential value'}
      value={draft}
      onChange={event => { setDraft(event.target.value); if (write.isSuccess) write.reset(); }}
    />
    <div className="flex flex-wrap items-center gap-2">
      <small className="text-text-muted">Revision {item.revision}{write.isSuccess && !draft ? ' · Saved' : ''}</small>
      <Button type="submit" disabled={!draft.trim() || revision !== item.revision} pending={write.isPending}>Save credential</Button>
      {draft && <Button variant="ghost" onClick={() => { setDraft(''); setRevision(item.revision); write.reset(); }}>Clear</Button>}
      {draft && revision !== item.revision && <Button variant="secondary" onClick={() => setRevision(item.revision)}>Review against current revision</Button>}
    </div>
    {write.error && <Alert>{write.error.message}</Alert>}
  </form>;
}

function SettingEditor({ item, onSave }: { item: Setting; onSave: (value: unknown, revision: number) => Promise<void> }) {
  const fieldId = useId();
  const [draft, setDraft] = useState<{ value: unknown; revision: number }>();
  const value = draft?.value ?? item.value;
  const write = useMutation({
    mutationFn: () => draft ? onSave(draft.value, draft.revision) : Promise.resolve(),
    onSuccess: () => setDraft(undefined),
  });
  const change = (value: unknown) => setDraft(previous => ({ value, revision: previous?.revision ?? item.revision }));
  const canEdit = item.key !== SETTING_KEYS.GOOGLE_CLIENT_ID;
  return <form className="grid max-w-[640px] gap-4 border-t border-border py-3" onSubmit={event => { event.preventDefault(); write.mutate(); }}>
    {typeof value === 'boolean' ? <div className="flex min-h-9 items-center gap-3">
      <Checkbox id={fieldId} checked={value} onCheckedChange={checked => change(checked === true)} />
      <Label htmlFor={fieldId}>{item.label}</Label>
    </div> : <InputField label={item.label}
      value={Array.isArray(value) ? value.join(', ') : typeof value === 'number' || typeof value === 'string' ? value : ''}
      type={typeof item.value === 'number' ? 'number' : 'text'} readOnly={!canEdit}
      onChange={event => change(Array.isArray(item.value) ? event.target.value.split(',').map(value => value.trim()) : typeof item.value === 'number' ? event.currentTarget.valueAsNumber : event.target.value)}
    />}
    <div className="flex flex-wrap items-center gap-2">
      <small className="text-text-muted">Revision {item.revision}{write.isSuccess && !draft ? ' · Saved' : ''}</small>
      {canEdit && <Button type="submit" disabled={!draft || draft.revision !== item.revision} pending={write.isPending}>Save</Button>}
      {draft && <Button variant="ghost" onClick={() => { setDraft(undefined); write.reset(); }}>Discard draft</Button>}
      {draft && draft.revision !== item.revision && <Button variant="secondary" onClick={() => setDraft({ value: draft.value, revision: item.revision })}>Review against current revision</Button>}
    </div>
    {draft && draft.revision !== item.revision && <p className="text-text-muted">Current saved value: {JSON.stringify(item.value)}</p>}
    {write.error && <Alert>{write.error.message}</Alert>}
  </form>;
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
  const { fetchNextPage, isFetching, hasNextPage, isFetchNextPageError } = history;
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
    onSuccess: async () => { setSelected(undefined); await Promise.all([history.refetch(), cache.invalidateQueries({ queryKey: [QUERY_KEYS.SETTINGS, accountId] })]); },
  });
  const items = history.data?.pages.flatMap(page => page.items) ?? [];
  return <><h1>Audit history</h1><Panel title="Recent changes" refreshing={Boolean(history.data && isFetching && !history.isFetchingNextPage)}>
    {history.isPending && <Skeleton />}
    {history.error && <Alert>{history.error.message} <Button variant="secondary" onClick={() => { if (isFetchNextPageError) void fetchNextPage(); else void history.refetch(); }}>Retry</Button></Alert>}
    {history.isSuccess && !items.length && <p>No changes recorded yet.</p>}
    <ul className="grid list-none gap-1">{items.map(item => <Item asChild key={item.id} variant="outline" className="justify-between"><li>
      <div><strong>{item.action}</strong> · {item.target}<p className="text-text-muted">{item.actor} · {new Date(item.at).toLocaleString()}</p></div>
      {item.action === 'setting.update' && <Button variant="secondary" onClick={() => { setSelected(item); restore.reset(); }}>Review restore</Button>}
    </li></Item>)}</ul>
    {selected && <Panel title="Restore previous setting">
      <p>Restore {selected.target} to <code>{JSON.stringify(selected.details.previous)}</code>?</p>
      <div className="flex flex-wrap items-center gap-2"><Button pending={restore.isPending} onClick={() => restore.mutate(selected)}>Restore setting</Button><Button variant="ghost" onClick={() => setSelected(undefined)}>Cancel</Button></div>
      {restore.error && <Alert>{restore.error.message}</Alert>}
    </Panel>}
    {history.isFetchingNextPage && <Skeleton rows={2} label="Loading audit entries" />}
    {hasNextPage && <><div ref={sentinel} /><Button variant="ghost" disabled={isFetching} onClick={() => void fetchNextPage()}>Load more</Button></>}
  </Panel></>;
}

function Access() {
  const [email, setEmail] = useState('');
  const invite = useMutation({
    mutationFn: () => api('/admin/accounts', { method: 'POST', body: { email } }),
    onSuccess: () => setEmail(''),
  });
  return <><h1>Access</h1><Panel title="Admit a Google account">
    <form className="grid gap-4" onSubmit={event => { event.preventDefault(); invite.mutate(); }}>
      <InputField label="Google account email" type="email" value={email} onChange={event => setEmail(event.target.value)} required />
      <Button type="submit" pending={invite.isPending}>Admit account</Button>
    </form>
    {invite.isSuccess && <Badge variant="secondary" role="status">Account admitted.</Badge>}
    {invite.error && <Alert>{invite.error.message}</Alert>}
  </Panel></>;
}
