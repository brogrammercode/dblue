import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, ChartNoAxesColumnIncreasing, LayoutGrid, LogOut } from 'lucide-react';
import { api, ApiError, type Account, type Bootstrap, type Workspace } from '@dblue/api-client';
import { AUTH_ERROR_MESSAGES, type AuthErrorCode, QUERY_KEYS, TRACKER_ID } from '@dblue/constants';
import {
  AuthLayout,
  BrandMark,
  Button,
  GoogleButton,
  Panel,
  ProfileCard,
  ProfileDialog,
  SidebarCount,
  SidebarSection,
  Skeleton,
  TagChip,
  ToastViewport,
  WorkspaceShell,
  railItemClassName,
  sidebarItemClassName,
  toast,
} from '@dblue/ui';
import { RequestQueue } from './request-queue';
import { useWorkspace } from './workspace-store';
import { ContactsOverlay, InboxDock, InboxPage, useOpenThread } from '../features/inbox/Inbox';
import { ChatOverlay } from '../features/inbox/ChatPanel';
import { detachPushInstallation, PushRefresh } from '../features/inbox/notification-preferences';

const Consistency = lazy(() => import('../features/consistency/Consistency'));
const TOOL_PATH = '/apps/' + TRACKER_ID;

export function App() {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const slotHeaderTitle = useWorkspace(state => state.headerTitle);
  const slotSidebar = useWorkspace(state => state.sidebar);
  const slotSubHeader = useWorkspace(state => state.subHeader);
  const slotInspector = useWorkspace(state => state.inspector);
  const slotInspectorLabel = useWorkspace(state => state.inspectorLabel);
  const slotOnCloseInspector = useWorkspace(state => state.onCloseInspector);
  const clear = useWorkspace(state => state.clear);
  const [profileOpen, setProfileOpen] = useState(false);
  const session = useQuery({ queryKey: [QUERY_KEYS.SESSION], retry: false, queryFn: ({ signal }) => api<Account>('/me', { signal }) });
  const updateProfile = useMutation({
    mutationFn: (payload: { name: string; avatarUrl: string | null }) =>
      api<Account>('/me', { method: 'PATCH', body: payload }),
    onSuccess: async updated => {
      cache.setQueryData([QUERY_KEYS.SESSION], updated);
      setProfileOpen(false);
      toast.success('Profile updated');
      await cache.invalidateQueries({ queryKey: [QUERY_KEYS.MEMBERS] });
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const workspace = useQuery<Workspace>({
    queryKey: [QUERY_KEYS.WORKSPACE, session.data?.id], enabled: Boolean(session.data),
    staleTime: query => query.state.data?.workspaceStaleMs ?? 0,
    gcTime: session.data ? cache.getQueryData<Workspace>([QUERY_KEYS.WORKSPACE, session.data.id])?.retentionMs : undefined,
    queryFn: ({ signal }) => api<Workspace>('/me/workspace', { signal }),
  });
  const concurrency = workspace.data?.concurrency;
  const queue = useMemo(() => concurrency ? new RequestQueue(concurrency) : undefined, [concurrency]);
  const logout = useMutation({
    mutationFn: async () => {
      await detachPushInstallation().catch(() => undefined);
      return api('/auth/logout', { method: 'POST' });
    },
    onSuccess: async () => {
      await cache.cancelQueries();
      cache.clear();
      useOpenThread.getState().open(null);
      useOpenThread.getState().choose(null);
      clear();
      toast.clear();
      navigate('/sign-in');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const sessionError = session.error && (!(session.error instanceof ApiError) || session.error.status !== 401)
    ? session.error
    : null;
  const lastSessionError = useRef<Error | null>(null);
  useEffect(() => {
    if (sessionError && lastSessionError.current !== sessionError) {
      lastSessionError.current = sessionError;
      toast.error(sessionError.message, { action: { label: 'Retry', onClick: () => void session.refetch() } });
    } else if (!sessionError) {
      lastSessionError.current = null;
    }
  }, [session, sessionError]);

  const lastWorkspaceError = useRef<Error | null>(null);
  useEffect(() => {
    if (workspace.error && lastWorkspaceError.current !== workspace.error) {
      lastWorkspaceError.current = workspace.error;
      toast.error(workspace.error.message, { action: { label: 'Retry', onClick: () => void workspace.refetch() } });
    } else if (!workspace.error) {
      lastWorkspaceError.current = null;
    }
  }, [workspace, workspace.error]);

  if (session.isPending) return (
    <>
      <AuthLayout brand="Dblue" title="Sign in to your workspace">
        <Skeleton label="Checking your session" rows={2} />
      </AuthLayout>
      <ToastViewport />
    </>
  );
  if (sessionError) {
    return (
      <>
        <AuthLayout brand="Dblue" title="Sign in to your workspace">
          <Button variant="secondary" onClick={() => void session.refetch()}>Retry</Button>
        </AuthLayout>
        <ToastViewport />
      </>
    );
  }
  if (!session.data || session.error) return location.pathname === '/sign-in'
    ? <><SignIn /><ToastViewport /></>
    : <Navigate to="/sign-in" replace />;

  const toolAvailable = workspace.data?.enabledTools.includes(TRACKER_ID);
  const inTool = location.pathname.startsWith(TOOL_PATH);
  const user = session.data;
  const headerTitle = (inTool && slotHeaderTitle) ? slotHeaderTitle : inTool ? 'Consistency Tracker' : location.pathname === '/inbox' ? 'Inbox' : 'All tools';
  const activeTracker = inTool ? location.pathname.slice(TOOL_PATH.length + 1).split('/')[0] : undefined;

  const defaultSidebar = (
    <SidebarSection title="Tools">
      <Link to="/" aria-current={!inTool ? 'page' : undefined} className={sidebarItemClassName}>
        <span className="inline-flex min-w-0 items-center gap-2.5">
          <LayoutGrid className="size-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
          <span className="truncate">All tools</span>
        </span>
        <SidebarCount>{toolAvailable ? 1 : 0}</SidebarCount>
      </Link>
      {toolAvailable && (
        <Link to={TOOL_PATH} aria-current={inTool ? 'page' : undefined} className={sidebarItemClassName}>
          <span className="inline-flex min-w-0 items-center gap-2.5">
            <ChartNoAxesColumnIncreasing className="size-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <span className="truncate">Consistency Tracker</span>
          </span>
        </Link>
      )}
    </SidebarSection>
  );

  return (
    <WorkspaceShell
      railLabel="Workspace"
      sidebarLabel={inTool ? 'Tool entities' : 'Workspace navigation'}
      title={headerTitle}
      headerMeta={<TagChip>{inTool ? 'Tool' : 'Workspace'}</TagChip>}
      rail={
        <>
          <Link to="/" title="All tools" aria-label="All tools" aria-current={!inTool ? 'page' : undefined} className={railItemClassName}>
            <LayoutGrid className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
          </Link>
          {toolAvailable && (
            <Link to={TOOL_PATH} title="Consistency Tracker" aria-label="Consistency Tracker" aria-current={inTool ? 'page' : undefined} className={railItemClassName}>
              <ChartNoAxesColumnIncreasing className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
            </Link>
          )}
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
        <Link to="/" className="inline-flex min-w-0 items-center gap-2 text-[13.5px] font-semibold tracking-[-0.015em] text-text no-underline">
          <BrandMark />
          <span className="truncate">Dblue</span>
        </Link>
      }
      sidebar={(inTool && slotSidebar) ? slotSidebar : defaultSidebar}
      sidebarFooter={
        <div className="grid gap-2">
          {queue && workspace.data && <InboxDock key={user.id} accountId={user.id} queue={queue} trackerId={activeTracker} pollMs={workspace.data.inboxPollMs} />}
          <ProfileCard name={user.name} email={user.email} avatarUrl={user.avatarUrl} onEdit={() => setProfileOpen(true)} />
        </div>
      }
      subHeader={inTool ? slotSubHeader : undefined}
      inspector={inTool ? slotInspector : undefined}
      inspectorLabel={slotInspectorLabel}
      onCloseInspector={slotOnCloseInspector ?? undefined}
    >
      {workspace.isPending ? <Skeleton label="Loading workspace" /> : workspace.error ? (
        <Panel title="Workspace unavailable">
          <Button variant="secondary" className="justify-self-start" onClick={() => void workspace.refetch()}>Retry</Button>
        </Panel>
      ) :
      <Routes>
        <Route path="/" element={
          <>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="grid gap-1">
                <h1>All tools</h1>
                <p className="text-[13.5px] text-text-muted">Launch a tool to manage its records and progress.</p>
              </div>
              <TagChip>{toolAvailable ? '1 active tool' : '0 active tools'}</TagChip>
            </div>
            {toolAvailable ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Link
                  to={TOOL_PATH}
                  className="group flex min-w-0 flex-col justify-between gap-3 rounded-[12px] border border-border bg-surface p-3.5 text-left no-underline transition-colors hover:border-border-strong hover:bg-[#fafafb]"
                >
                  <div className="flex items-start gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-[8px] border border-border bg-muted text-text">
                      <ChartNoAxesColumnIncreasing className="size-4" strokeWidth={1.6} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="truncate text-[13.5px]/5 font-semibold text-text">Consistency Tracker</h2>
                        <ArrowUpRight className="size-3.5 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-text" aria-hidden="true" />
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[12.5px]/4 text-text-muted">Daily binary check-ins with rolling 12-month heatmaps and streaks.</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[11.5px] text-text-muted">
                    <div className="flex items-center gap-1.5">
                      <TagChip className="px-1.5 py-0 text-[11px]">Daily</TagChip>
                      <TagChip className="px-1.5 py-0 text-[11px]">Shared</TagChip>
                    </div>
                    <span className="inline-flex items-center gap-1 font-medium text-text-secondary">
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
                      Active
                    </span>
                  </div>
                </Link>
              </div>
            ) : (
              <Panel title="No tools are available"><p className="text-text-muted">Enabled tools will appear here.</p></Panel>
            )}
          </>
        } />
        <Route path="/sign-in" element={<Navigate to="/" replace />} />
        <Route path="/inbox" element={queue ? <InboxPage accountId={user.id} queue={queue} /> : <Skeleton label="Loading Inbox" />} />
        <Route path={TOOL_PATH + '/*'} element={toolAvailable && queue && workspace.data ? <Suspense fallback={<Skeleton />}><Consistency account={user} policy={workspace.data} queue={queue} /></Suspense> : <Panel title="This tool is unavailable"><Button asChild variant="ghost" className="justify-self-start"><Link to="/">Return to all tools</Link></Button></Panel>} />
        <Route path="*" element={<Panel title="Page not found"><Button asChild variant="ghost" className="justify-self-start"><Link to="/">Return to all tools</Link></Button></Panel>} />
      </Routes>}
      <ProfileDialog
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        name={user.name}
        email={user.email}
        avatarUrl={user.avatarUrl}
        pending={updateProfile.isPending}
        onSave={payload => updateProfile.mutate(payload)}
        onError={message => toast.error(message)}
      />
      {queue && workspace.data && <><ContactsOverlay accountId={user.id} queue={queue} /><ChatOverlay accountId={user.id} queue={queue} pollMs={workspace.data.chatPollMs} /></>}
      <PushRefresh accountId={user.id} />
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

function SignIn() {
  const location = useLocation();
  const callbackError = authErrorMessage(location.search);
  const bootstrap = useQuery({ queryKey: [QUERY_KEYS.BOOTSTRAP], queryFn: ({ signal }) => api<Bootstrap>('/bootstrap', { signal }) });
  const start = useMutation({
    mutationFn: () => api<{ authorizationUrl: string }>('/auth/google/start', { method: 'POST', body: {} }),
    onSuccess: ({ authorizationUrl }) => redirectToGoogle(authorizationUrl),
    onError: (error: Error) => toast.error(error.message),
  });
  const lastCallbackError = useRef('');
  useEffect(() => {
    if (callbackError && lastCallbackError.current !== callbackError) {
      lastCallbackError.current = callbackError;
      toast.error(callbackError);
    }
  }, [callbackError]);
  const lastBootstrapError = useRef<Error | null>(null);
  useEffect(() => {
    if (bootstrap.error && lastBootstrapError.current !== bootstrap.error) {
      lastBootstrapError.current = bootstrap.error;
      toast.error(bootstrap.error.message, { action: { label: 'Retry', onClick: () => void bootstrap.refetch() } });
    } else if (!bootstrap.error) {
      lastBootstrapError.current = null;
    }
  }, [bootstrap, bootstrap.error]);
  return <AuthLayout
    brand="Dblue"
    title="Sign in to your workspace"
    description="Use the Google account invited to your workspace."
    footer={<span>Invite-only workspace. Ask your admin for access.</span>}
  >
    {bootstrap.isPending ? <Skeleton rows={1} /> : null}
    {bootstrap.data && !bootstrap.data.googleClientId && <p className="text-text-muted">Workspace setup is required. Ask the administrator to complete it in Dblue Admin.</p>}
    {bootstrap.data?.googleClientId && <GoogleButton pending={start.isPending} onClick={() => start.mutate()} />}
    {bootstrap.error && <Button variant="secondary" onClick={() => { void bootstrap.refetch(); }}>Retry</Button>}
  </AuthLayout>;
}
