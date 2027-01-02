import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, type Account, type Audit, type Bootstrap, type Page, type Setting } from '@dblue/api-client';
import { QUERY_KEYS, SETTING_KEYS } from '@dblue/constants';
import { Alert, Badge, Button, Checkbox, GoogleButton, InputField, Item, Label, Panel, Skeleton } from '@dblue/ui';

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
  if (session.isPending || (!session.data?.admin && bootstrap.isPending)) return <main className="mx-auto w-full max-w-[1248px] px-4 py-5 md:p-8"><Skeleton label="Loading admin" /></main>;
  if (session.error && (!(session.error instanceof ApiError) || session.error.status !== 401)) {
    return <main className="mx-auto w-full max-w-[1248px] px-4 py-5 md:p-8"><Alert>{session.error.message}<Button variant="secondary" onClick={() => void session.refetch()}>Retry</Button></Alert></main>;
  }
  if (!session.data || session.error) {
    if (bootstrap.error) return <main className="mx-auto w-full max-w-[1248px] px-4 py-5 md:p-8"><Alert>{bootstrap.error.message}<Button variant="secondary" onClick={() => void bootstrap.refetch()}>Retry</Button></Alert></main>;
    const setup = bootstrap.data?.setupAvailable;
    const route = setup ? '/manage/setup' : '/sign-in';
    if (location.pathname !== route) return <Navigate to={route} replace />;
    return <main className="mx-auto mt-[8vh] grid w-full max-w-[640px] gap-4 px-4 py-5 md:p-8"><h1>Dblue Admin</h1>
      <Identity setup={Boolean(setup)} clientId={bootstrap.data?.googleClientId ?? ''} onDone={async () => {
        await cache.invalidateQueries({ queryKey: [QUERY_KEYS.SESSION] });
        navigate('/manage/settings');
      }} />
    </main>;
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

function Identity({ setup, clientId, onDone }: { setup: boolean; clientId: string; onDone: () => Promise<void> }) {
  const [proposal, setProposal] = useState<{ clientId: string; origins: string[]; setupToken: string }>();
  const [setupFields, setSetupFields] = useState({ clientId: '', origins: window.location.origin });
  const [formError, setFormError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const effectiveId = setup ? proposal?.clientId : clientId;
  const challenge = useQuery({
    queryKey: ['challenge', attempt], enabled: Boolean(effectiveId),
    queryFn: ({ signal }) => api<{ nonce: string }>('/auth/challenge', { signal }), staleTime: Infinity, gcTime: 0,
  });
  const login = useMutation({
    mutationFn: (credential: string) => api<Account>(setup ? '/setup/complete' : '/auth/google', {
      method: 'POST', body: setup ? { ...proposal, credential } : { credential },
    }),
    onSuccess: async () => { setProposal(undefined); await onDone(); },
    onError: () => { setProposal(undefined); setAttempt(value => value + 1); },
  });
  const configure = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    login.reset();
    setFormError('');
    const id = String(fields.get('clientId')).trim().replace(/^GOOGLE_CLIENT_ID\s*=\s*/, '');
    const inputOrigins = String(fields.get('origins')).trim();
    const origins = inputOrigins.split(',').map(value => value.trim().replace(/\/$/, '')).filter(Boolean);
    const setupToken = String(fields.get('setupToken')).trim().replace(/^INITIAL_ADMIN_SETUP_TOKEN\s*=\s*/, '');
    setSetupFields({ clientId: id, origins: inputOrigins });
    if (!/^[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(id)) {
      setFormError('Google client ID: enter the Web application client ID ending in .apps.googleusercontent.com.');
      return;
    }
    if (!origins.includes(window.location.origin)) {
      setFormError('Allowed origins: include ' + window.location.origin + ' for this admin screen.');
      return;
    }
    if (setupToken.length < 32 || setupToken.length > 256) {
      setFormError('One-time setup secret: copy the complete value of INITIAL_ADMIN_SETUP_TOKEN from .env.local.');
      return;
    }
    setProposal({ clientId: id, origins, setupToken });
    event.currentTarget.reset();
    setAttempt(value => value + 1);
  };
  return <Panel title={setup ? 'Set up the first administrator' : 'Sign in to Admin'}>
    {setup && !proposal && <form className="grid gap-4" onSubmit={configure}>
      <InputField label="Google client ID" required name="clientId" defaultValue={setupFields.clientId} />
      <InputField label="Allowed origins, separated by commas" required name="origins" defaultValue={setupFields.origins} />
      <InputField label="One-time setup secret" required type="password" name="setupToken" autoComplete="off" />
      <Button type="submit">Continue to Google</Button>
    </form>}
    {effectiveId && challenge.isPending && <Skeleton rows={1} />}
    {effectiveId && challenge.data && !login.isPending && <GoogleButton clientId={effectiveId} nonce={challenge.data.nonce} onCredential={value => login.mutate(value)} />}
    {setup && proposal && !login.isPending && <Button variant="ghost" className="justify-self-start" onClick={() => setProposal(undefined)}>Change setup details</Button>}
    {login.isPending && <Button pending>Verifying sign-in</Button>}
    {challenge.error && <Alert>{challenge.error.message} <Button variant="secondary" onClick={() => void challenge.refetch()}>Retry</Button></Alert>}
    {formError && <Alert>{formError}</Alert>}
    {login.error && <Alert>
      {login.error.message}
      {login.error instanceof ApiError && login.error.fieldErrors.length > 0 && <ul className="list-disc pl-5">
        {login.error.fieldErrors.map(({ field, message }) => {
          const label = field === 'clientId' ? 'Google client ID' : field === 'setupToken' ? 'One-time setup secret'
            : field.startsWith('origins') ? 'Allowed origins' : field === 'credential' ? 'Google sign-in response' : 'Setup request';
          return <li key={field + message}>{label}: {message}</li>;
        })}
      </ul>}
    </Alert>}
  </Panel>;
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
  </>;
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
