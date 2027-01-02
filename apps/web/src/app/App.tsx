import { lazy, Suspense, useMemo } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChartNoAxesColumnIncreasing, LayoutGrid, X } from 'lucide-react';
import { api, ApiError, type Account, type Bootstrap, type Workspace } from '@dblue/api-client';
import { AUTH_ERROR_MESSAGES, type AuthErrorCode, QUERY_KEYS, TRACKER_ID } from '@dblue/constants';
import { Alert, AuthLayout, Button, Card, CardContent, CardDescription, GoogleButton, Panel, Skeleton } from '@dblue/ui';
import { RequestQueue } from './request-queue';
import { useWorkspace } from './workspace-store';

const Consistency = lazy(() => import('../features/consistency/Consistency'));
const TOOL_PATH = '/apps/' + TRACKER_ID;

export function App() {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const tabs = useWorkspace(state => state.tabs);
  const open = useWorkspace(state => state.open);
  const close = useWorkspace(state => state.close);
  const clear = useWorkspace(state => state.clear);
  const session = useQuery({ queryKey: [QUERY_KEYS.SESSION], retry: false, queryFn: ({ signal }) => api<Account>('/me', { signal }) });
  const workspace = useQuery<Workspace>({
    queryKey: [QUERY_KEYS.WORKSPACE, session.data?.id], enabled: Boolean(session.data),
    staleTime: query => query.state.data?.workspaceStaleMs ?? 0,
    gcTime: session.data ? cache.getQueryData<Workspace>([QUERY_KEYS.WORKSPACE, session.data.id])?.retentionMs : undefined,
    queryFn: ({ signal }) => api<Workspace>('/me/workspace', { signal }),
  });
  const concurrency = workspace.data?.concurrency;
  const queue = useMemo(() => concurrency ? new RequestQueue(concurrency) : undefined, [concurrency]);
  const logout = useMutation({
    mutationFn: () => api('/auth/logout', { method: 'POST' }),
    onSuccess: async () => {
      await cache.cancelQueries();
      cache.clear();
      clear();
      navigate('/sign-in');
    },
  });

  if (session.isPending) return <AuthLayout brand="Dblue" title="Sign in to your workspace">
    <Skeleton label="Checking your session" rows={2} />
  </AuthLayout>;
  if (session.error && (!(session.error instanceof ApiError) || session.error.status !== 401)) {
    return <AuthLayout brand="Dblue" title="Sign in to your workspace">
      <Alert>{session.error.message} <Button variant="secondary" onClick={() => void session.refetch()}>Retry</Button></Alert>
    </AuthLayout>;
  }
  if (!session.data || session.error) return location.pathname === '/sign-in'
    ? <SignIn />
    : <Navigate to="/sign-in" replace />;

  const toolAvailable = workspace.data?.enabledTools.includes(TRACKER_ID);
  const railActive = location.pathname.startsWith(TOOL_PATH);
  const user = session.data;
  return <div className="grid min-h-screen grid-cols-1 md:grid-cols-[64px_minmax(0,1fr)]">
    <nav className="flex gap-2 border-b border-border bg-rail px-4 py-1 md:grid md:content-start md:justify-items-center md:border-b-0 md:border-r md:px-0 md:py-3 [&_a[aria-current]]:bg-selected [&_a[aria-current]]:shadow-[inset_3px_0_var(--color-primary)]" aria-label="Workspace">
      <Button asChild variant="ghost" className="size-11 p-0"><Link to="/" title="All tools" aria-label="All tools" aria-current={!railActive ? 'page' : undefined}><LayoutGrid className="size-5" /></Link></Button>
      {toolAvailable && <Button asChild variant="ghost" className="size-11 p-0"><Link to={TOOL_PATH} title="Consistency Tracker" aria-label="Consistency Tracker" aria-current={railActive ? 'page' : undefined} onClick={() => open({ id: TRACKER_ID, name: 'Consistency Tracker' })}><ChartNoAxesColumnIncreasing className="size-5" /></Link></Button>}
    </nav>
    <div className="min-w-0">
      <header className="flex min-h-12 items-center justify-between gap-3 border-b border-border bg-surface px-6 py-2 md:min-h-14"><Button asChild variant="ghost" className="font-bold"><Link to="/">Dblue</Link></Button><div className="flex flex-wrap items-center gap-2"><span className="text-text-muted">{user.name}</span><Button variant="secondary" pending={logout.isPending} onClick={() => logout.mutate()}>Sign out</Button></div></header>
      {tabs.length > 0 && <nav className="flex gap-3 overflow-auto border-b border-border px-6" aria-label="Open tools">{tabs.map(tab => <div key={tab.id} className="flex items-center gap-1 whitespace-nowrap"><Button asChild variant="ghost" className="aria-current:bg-selected"><Link to={'/apps/' + tab.id} aria-current={location.pathname.startsWith('/apps/' + tab.id) ? 'page' : undefined}>{tab.name}</Link></Button><Button variant="ghost" aria-label={'Close ' + tab.name} onClick={() => { close(tab.id); if (railActive) navigate('/'); }}><X className="size-3.5" /></Button></div>)}</nav>}
      <main className="mx-auto grid w-full max-w-[1248px] gap-4 px-4 py-5 md:p-8">
        {logout.error && <Alert>{logout.error.message}</Alert>}
        {workspace.isPending ? <Skeleton label="Loading workspace" /> : workspace.error ? <Alert>{workspace.error.message}<Button variant="secondary" onClick={() => void workspace.refetch()}>Retry</Button></Alert> :
        <Routes>
          <Route path="/" element={<><div><h1>All tools</h1><p className="text-text-muted">Choose a tool to get started.</p></div>
            {toolAvailable ? <Card className="w-full max-w-[360px] border border-border py-0 ring-0 focus-within:overflow-visible">
              <CardContent className="p-0"><Button asChild variant="ghost" className="grid h-auto w-full justify-items-start gap-3 p-5 text-left whitespace-normal">
                <Link to={TOOL_PATH} onClick={() => open({ id: TRACKER_ID, name: 'Consistency Tracker' })}>
                  <ChartNoAxesColumnIncreasing className="size-6" /><h2>Consistency Tracker</h2><CardDescription className="font-normal">Check in each day and see your progress over time.</CardDescription>
                </Link>
              </Button></CardContent>
            </Card> : <Panel title="No tools are available"><p className="text-text-muted">Enabled tools will appear here.</p></Panel>}</>} />
          <Route path="/sign-in" element={<Navigate to="/" replace />} />
          <Route path={TOOL_PATH + '/*'} element={toolAvailable && queue && workspace.data ? <Suspense fallback={<Skeleton />}><Consistency account={user} policy={workspace.data} queue={queue} /></Suspense> : <Panel title="This tool is unavailable"><Button asChild variant="ghost" className="justify-self-start"><Link to="/">Return to all tools</Link></Button></Panel>} />
          <Route path="*" element={<Panel title="Page not found"><Button asChild variant="ghost" className="justify-self-start"><Link to="/">Return to all tools</Link></Button></Panel>} />
        </Routes>}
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

function SignIn() {
  const location = useLocation();
  const callbackError = authErrorMessage(location.search);
  const bootstrap = useQuery({ queryKey: [QUERY_KEYS.BOOTSTRAP], queryFn: ({ signal }) => api<Bootstrap>('/bootstrap', { signal }) });
  const start = useMutation({
    mutationFn: () => api<{ authorizationUrl: string }>('/auth/google/start', { method: 'POST', body: {} }),
    onSuccess: ({ authorizationUrl }) => redirectToGoogle(authorizationUrl),
  });
  return <AuthLayout
    brand="Dblue"
    title="Sign in to your workspace"
    description="Use the Google account invited to your workspace."
    footer={<span>Invite-only workspace. Ask your admin for access.</span>}
  >
    {bootstrap.isPending ? <Skeleton rows={1} /> : null}
    {bootstrap.data && !bootstrap.data.googleClientId && <p className="text-text-muted">Workspace setup is required. Ask the administrator to complete it in Dblue Admin.</p>}
    {bootstrap.data?.googleClientId && <GoogleButton pending={start.isPending} onClick={() => start.mutate()} />}
    {(start.error || (!start.isPending && callbackError)) && <Alert>{start.error?.message ?? callbackError}</Alert>}
    {bootstrap.error && <Alert>{bootstrap.error.message}<Button variant="secondary" onClick={() => { void bootstrap.refetch(); }}>Retry</Button></Alert>}
  </AuthLayout>;
}
