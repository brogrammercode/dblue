import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, Route, Routes, useLocation, useNavigate, useParams } from 'react-router';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  ChartNoAxesColumnIncreasing,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Users,
} from 'lucide-react';
import { api, ApiError, type Account, type Heatmap, type Member, type Page, type Tracker, type TrackerItem, type Workspace } from '@dblue/api-client';
import { MAX_TRACKER_NAME_LENGTH, QUERY_KEYS, TRACKER_ID } from '@dblue/constants';
import {
  ActionMenu,
  ActionMenuGroup,
  ActionMenuItem,
  ActionMenuSeparator,
  Badge,
  Button,
  CompactCard,
  ConfirmDialog,
  ContextTab,
  ContextTabs,
  HoldToDeleteItem,
  InputField,
  Panel,
  SidePanel,
  SidebarSection,
  Skeleton,
  SkeletonBlock,
  TagChip,
  TopBarButton,
  sidebarItemClassName,
  toast,
} from '@dblue/ui';
import { RequestQueue } from '../../app/request-queue';
import { useWorkspace } from '../../app/workspace-store';

const TOOL_PATH = '/apps/' + TRACKER_ID;
const LIST_FIELDS = 'id,name,status,date,owner';
const accessLost = (error: Error | null) => error instanceof ApiError && [401, 403, 404].includes(error.status);

type Context = { account: Account; policy: Workspace; queue: RequestQueue };
type InspectorState =
  | { kind: 'none' }
  | { kind: 'create' }
  | { kind: 'edit' }
  | { kind: 'members' }
  | { kind: 'day'; date: string };

function formatDayHeading(iso: string) {
  const date = new Date(iso + 'T00:00:00Z');
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function actorInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function Consistency(context: Context) {
  const { account, policy, queue } = context;
  const cache = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const setSlots = useWorkspace(state => state.setSlots);
  const clearSlots = useWorkspace(state => state.clear);

  const [archived, setArchived] = useState(false);
  const [creatingName, setCreatingName] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmCreateOpen, setConfirmCreateOpen] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const lastListError = useRef<Error | null>(null);

  const listKey = [QUERY_KEYS.TRACKERS, account.id, archived, LIST_FIELDS, policy.batchSize];
  const list = useInfiniteQuery<Page<TrackerItem>, Error, InfiniteData<Page<TrackerItem>>, typeof listKey, string | null>({
    queryKey: listKey,
    initialPageParam: null as string | null,
    getNextPageParam: page => page.nextCursor ?? undefined,
    staleTime: policy.trackerStaleMs,
    gcTime: policy.retentionMs,
    queryFn: ({ pageParam, signal }) => {
      const query = new URLSearchParams({ fields: LIST_FIELDS, archived: String(archived), limit: String(policy.batchSize) });
      if (pageParam) query.set('cursor', pageParam);
      return queue.run(() => api<Page<TrackerItem>>('/trackers?' + query, { signal }), signal, 1);
    },
  });

  const { fetchNextPage, hasNextPage, isFetching, isFetchNextPageError, refetch: refetchList } = list;
  useEffect(() => {
    if (list.error && lastListError.current !== list.error) {
      lastListError.current = list.error;
      toast.error(list.error.message, {
        action: {
          label: 'Retry',
          onClick: () => {
            if (isFetchNextPageError) void fetchNextPage();
            else void refetchList();
          },
        },
      });
    } else if (!list.error) {
      lastListError.current = null;
    }
  }, [fetchNextPage, isFetchNextPageError, list.error, refetchList]);
  useEffect(() => {
    if (!sentinel.current || !hasNextPage || isFetching || isFetchNextPageError || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) void fetchNextPage({ cancelRefetch: false });
    }, { rootMargin: '100px' });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetching, isFetchNextPageError]);

  const create = useMutation({
    mutationFn: () => api<Tracker>('/trackers', {
      method: 'POST',
      body: { name: creatingName.trim(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
    }),
    onSuccess: async tracker => {
      setConfirmCreateOpen(false);
      setCreatingName('');
      setCreateOpen(false);
      setArchived(false);
      toast.success('Tracker created');
      await cache.invalidateQueries({ queryKey: [QUERY_KEYS.TRACKERS, account.id] });
      navigate(TOOL_PATH + '/' + tracker.id);
    },
    onError: (error: Error) => {
      setConfirmCreateOpen(false);
      toast.error(error.message);
    },
  });

  const {
    mutate: createTracker,
    reset: resetCreate,
    isPending: isCreating,
  } = create;

  const items = useMemo(() => list.data?.pages.flatMap(page => page.items) ?? [], [list.data]);

  const openCreate = useCallback(() => {
    resetCreate();
    setCreatingName('');
    setCreateOpen(true);
  }, [resetCreate]);

  const closeCreate = useCallback(() => {
    if (isCreating) return;
    setCreateOpen(false);
    resetCreate();
  }, [isCreating, resetCreate]);

  // Populate Zone 2 secondary sidebar with actual tracker entities (never open tabs).
  const sidebarNode = useMemo(() => (
    <>
      <Link to="/" className={sidebarItemClassName}>
        <span className="inline-flex min-w-0 items-center gap-2">
          <ArrowLeft className="size-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
          <span className="truncate">All tools</span>
        </span>
      </Link>

      <div className="mt-3 px-1">
        <div className="grid grid-cols-2 gap-1 rounded-[8px] border border-border bg-muted/60 p-0.5">
          <button
            type="button"
            onClick={() => setArchived(false)}
            className={
              !archived
                ? 'h-7 cursor-pointer rounded-[6px] bg-surface text-[12px] font-medium text-text shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                : 'h-7 cursor-pointer rounded-[6px] text-[12px] font-medium text-text-muted hover:text-text'
            }
          >
            Active
          </button>
          <button
            type="button"
            onClick={() => setArchived(true)}
            className={
              archived
                ? 'h-7 cursor-pointer rounded-[6px] bg-surface text-[12px] font-medium text-text shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                : 'h-7 cursor-pointer rounded-[6px] text-[12px] font-medium text-text-muted hover:text-text'
            }
          >
            Archived
          </button>
        </div>
      </div>

      <SidebarSection
        title={archived ? 'Archived' : 'Trackers'}
        action={
          !archived ? (
            <TopBarButton
              aria-label="New tracker"
              className="size-6"
              onClick={openCreate}
            >
              <Plus className="size-3.5" aria-hidden="true" />
            </TopBarButton>
          ) : undefined
        }
      >
        {list.isPending && <div className="px-1.5 py-2"><Skeleton rows={3} label="Loading trackers" /></div>}
        {list.error && (
          <div className="px-1.5 py-2">
            <Button variant="secondary" className="h-8 min-h-8 w-full px-2 text-[12px]" onClick={() => { if (isFetchNextPageError) void fetchNextPage(); else void refetchList(); }}>
              Retry loading trackers
            </Button>
          </div>
        )}
        {!accessLost(list.error) && list.isSuccess && items.length === 0 && (
          <p className="px-2.5 py-2 text-[12.5px] text-text-muted">
            No {archived ? 'archived' : 'active'} trackers yet.
          </p>
        )}
        {!accessLost(list.error) && items.map(item => (
          <Link
            key={item.id}
            to={TOOL_PATH + '/' + item.id}
            aria-current={location.pathname === TOOL_PATH + '/' + item.id ? 'page' : undefined}
            className={sidebarItemClassName}
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <ChartNoAxesColumnIncreasing className="size-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <span className="truncate">{item.name}</span>
            </span>
            <span className="shrink-0 text-[11px] font-normal text-text-muted">
              {item.owner ? 'Owner' : 'Member'}
            </span>
          </Link>
        ))}
        {list.isFetchingNextPage && <div className="px-1.5 py-1"><Skeleton rows={2} label="Loading more trackers" /></div>}
        {hasNextPage && (
          <>
            <div ref={sentinel} aria-hidden="true" />
            <Button variant="ghost" className="h-8 min-h-8 justify-start px-2.5 text-[12.5px]" disabled={isFetching} onClick={() => void fetchNextPage({ cancelRefetch: false })}>
              Load more
            </Button>
          </>
        )}
      </SidebarSection>
    </>
  ), [archived, fetchNextPage, hasNextPage, isFetchNextPageError, isFetching, items, list.error, list.isPending, list.isSuccess, list.isFetchingNextPage, location.pathname, openCreate, refetchList]);

  useEffect(() => {
    setSlots({ sidebar: sidebarNode });
  }, [setSlots, sidebarNode]);

  useEffect(() => {
    return () => { clearSlots(); };
  }, [clearSlots]);

  const createInspector = useMemo(() => createOpen ? (
    <SidePanel
      title="New tracker"
      description="Create a daily binary consistency tracker."
      onClose={closeCreate}
      footer={
        <>
          <Button variant="ghost" disabled={isCreating} onClick={closeCreate}>Cancel</Button>
          <Button type="submit" form="create-tracker-form" pending={isCreating}>Create tracker</Button>
        </>
      }
    >
      <form
        id="create-tracker-form"
        className="grid gap-4"
        onSubmit={event => {
          event.preventDefault();
          if (!creatingName.trim()) {
            toast.error('Enter a tracker name.');
            return;
          }
          setConfirmCreateOpen(true);
        }}
      >
        <InputField
          label="Tracker name"
          placeholder="e.g. Daily reading"
          autoFocus
          required
          maxLength={MAX_TRACKER_NAME_LENGTH}
          value={creatingName}
          onChange={event => setCreatingName(event.target.value)}
        />
        <div className="grid gap-1.5">
          <span className="text-[13px]/4 font-medium text-[#18181b]">Time zone</span>
          <div className="flex h-10 items-center rounded-[9px] border border-input-border bg-surface px-3 text-[13px] text-text-secondary">
            {Intl.DateTimeFormat().resolvedOptions().timeZone}
          </div>
          <p className="text-[12px] text-text-muted">Locked on creation so travel does not shift past check-ins.</p>
        </div>
      </form>
    </SidePanel>
  ) : null, [closeCreate, createOpen, creatingName, isCreating]);

  return (
    <>
      <Routes>
        <Route
          index
          element={
            <ConsistencyIndex
              count={items.length}
              archived={archived}
              onCreate={openCreate}
              createInspector={createInspector}
              closeCreate={closeCreate}
            />
          }
        />
        <Route
          path=":trackerId"
          element={
            <TrackerDetail
              {...context}
              onCreate={openCreate}
              createInspector={createOpen ? createInspector : null}
              closeCreate={closeCreate}
            />
          }
        />
      </Routes>
      <ConfirmDialog
        open={confirmCreateOpen}
        onClose={() => setConfirmCreateOpen(false)}
        onConfirm={() => createTracker()}
        title="Create tracker?"
        description={<>Create <strong>{creatingName.trim()}</strong> using time zone <span className="font-mono text-[12.5px]">{Intl.DateTimeFormat().resolvedOptions().timeZone}</span>?</>}
        confirmLabel="Create tracker"
        pending={isCreating}
      />
    </>
  );
}

function ConsistencyIndex({
  count,
  archived,
  onCreate,
  createInspector,
  closeCreate,
}: {
  count: number;
  archived: boolean;
  onCreate: () => void;
  createInspector: React.ReactNode;
  closeCreate: () => void;
}) {
  const setSlots = useWorkspace(state => state.setSlots);

  useEffect(() => {
    setSlots({
      headerTitle: 'Consistency Tracker',
      subHeader: null,
      inspector: createInspector,
      inspectorLabel: 'New tracker',
      onCloseInspector: createInspector ? closeCreate : null,
    });
  }, [closeCreate, createInspector, setSlots]);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h1>Consistency Tracker</h1>
          <p className="text-text-muted">Track daily habits with independent heatmaps per member.</p>
        </div>
        <Button onClick={onCreate}>
          <Plus className="size-4" aria-hidden="true" />
          New tracker
        </Button>
      </div>
      <Panel title={archived ? 'Archived trackers' : 'Select a tracker'}>
        <p className="text-text-muted">
          {count > 0
            ? 'Choose a tracker from the sidebar to view your heatmap, or create a new one.'
            : 'No trackers yet. Click New tracker to start tracking a daily habit.'}
        </p>
      </Panel>
    </>
  );
}

function dates(data: Heatmap) {
  const first = Date.parse(data.start + 'T00:00:00Z');
  const last = Date.parse(data.today + 'T00:00:00Z');
  const result: string[] = [];
  for (let at = first; at <= last; at += 86400000) result.push(new Date(at).toISOString().slice(0, 10));
  return result;
}

function TrackerDetail({
  account,
  policy,
  queue,
  onCreate,
  createInspector,
  closeCreate,
}: Context & {
  onCreate: () => void;
  createInspector: React.ReactNode;
  closeCreate: () => void;
}) {
  const { trackerId: id } = useParams();
  const cache = useQueryClient();
  const setSlots = useWorkspace(state => state.setSlots);

  const [scopeTab, setScopeTab] = useState<'all' | 'you' | string>('all');
  const [panel, setPanel] = useState<InspectorState>({ kind: 'none' });
  const [editName, setEditName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState<
    | null
    | { kind: 'rename'; name: string }
    | { kind: 'archive'; archived: boolean }
    | { kind: 'checkin'; date: string; complete: boolean }
    | { kind: 'addMember'; email: string }
    | { kind: 'removeMember'; member: Member }
  >(null);

  const trackerKey = [QUERY_KEYS.TRACKER, account.id, id];
  const heatmapKey = [QUERY_KEYS.HEATMAP, account.id, id];
  const membersKey = [QUERY_KEYS.MEMBERS, account.id, id];

  const tracker = useQuery({
    queryKey: trackerKey,
    enabled: Boolean(id),
    staleTime: policy.trackerStaleMs,
    gcTime: policy.retentionMs,
    queryFn: ({ signal }) => queue.run(() => api<Tracker>('/trackers/' + id, { signal }), signal, 2),
  });
  const heatmap = useQuery({
    queryKey: heatmapKey,
    enabled: Boolean(id),
    staleTime: policy.trackerStaleMs,
    gcTime: policy.retentionMs,
    queryFn: ({ signal }) => queue.run(() => api<Heatmap>('/trackers/' + id + '/heatmap', { signal }), signal, 1),
  });
  const isOwner = Boolean(tracker.data?.owner);
  const roster = useQuery({
    queryKey: membersKey,
    enabled: Boolean(id && isOwner),
    staleTime: policy.trackerStaleMs,
    gcTime: policy.retentionMs,
    queryFn: ({ signal }) => queue.run(() => api<Member[]>('/trackers/' + id + '/members', { signal }), signal),
  });

  const lastTrackerError = useRef<Error | null>(null);
  const lastHeatmapError = useRef<Error | null>(null);
  const lastRosterError = useRef<Error | null>(null);
  const { refetch: refetchTracker } = tracker;
  const { refetch: refetchHeatmap } = heatmap;
  const { isPending: rosterPending, error: rosterError, refetch: refetchRoster } = roster;

  useEffect(() => {
    if (tracker.error && !accessLost(tracker.error) && lastTrackerError.current !== tracker.error) {
      lastTrackerError.current = tracker.error;
      toast.error(tracker.error.message, { action: { label: 'Retry', onClick: () => void refetchTracker() } });
    } else if (!tracker.error) lastTrackerError.current = null;
  }, [refetchTracker, tracker.error]);

  useEffect(() => {
    if (heatmap.error && !accessLost(heatmap.error) && lastHeatmapError.current !== heatmap.error) {
      lastHeatmapError.current = heatmap.error;
      toast.error(heatmap.error.message, { action: { label: 'Retry', onClick: () => void refetchHeatmap() } });
    } else if (!heatmap.error) lastHeatmapError.current = null;
  }, [heatmap.error, refetchHeatmap]);

  useEffect(() => {
    if (rosterError && !accessLost(rosterError) && lastRosterError.current !== rosterError) {
      lastRosterError.current = rosterError;
      toast.error(rosterError.message, { action: { label: 'Retry', onClick: () => void refetchRoster() } });
    } else if (!rosterError) lastRosterError.current = null;
  }, [refetchRoster, rosterError]);

  const update = useMutation({
    mutationFn: (body: { name?: string; archived?: boolean }) => api<Tracker>('/trackers/' + id, { method: 'PATCH', body }),
    onSuccess: async (value, body) => {
      setPendingConfirm(null);
      cache.setQueryData(trackerKey, value);
      toast.success(
        body.archived === true
          ? 'Tracker archived'
          : body.archived === false
            ? 'Tracker restored'
            : 'Tracker updated',
      );
      await cache.invalidateQueries({ queryKey: [QUERY_KEYS.TRACKERS, account.id] });
    },
    onError: (error: Error) => {
      setPendingConfirm(null);
      toast.error(error.message);
    },
  });
  const check = useMutation({
    mutationFn: (input: { date: string; complete: boolean }) => api('/trackers/' + id + '/check-ins/' + input.date, { method: 'PUT', body: { complete: input.complete } }),
    onSuccess: async (_, input) => {
      setPendingConfirm(null);
      toast.success(input.complete ? `Checked in for ${input.date}` : `Check-in removed for ${input.date}`);
      await cache.invalidateQueries({ queryKey: heatmapKey });
    },
    onError: (error: Error) => {
      setPendingConfirm(null);
      toast.error(error.message);
    },
  });
  const addMember = useMutation({
    mutationFn: (email: string) => api('/trackers/' + id + '/members', { method: 'POST', body: { email } }),
    onSuccess: async () => {
      setPendingConfirm(null);
      setMemberEmail('');
      toast.success('Member added');
      await cache.invalidateQueries({ queryKey: membersKey });
    },
    onError: (error: Error) => {
      setPendingConfirm(null);
      toast.error(error.message);
    },
  });
  const removeMember = useMutation({
    mutationFn: (memberId: string) => api('/trackers/' + id + '/members/' + memberId, { method: 'DELETE' }),
    onSuccess: async (_, memberId) => {
      setPendingConfirm(null);
      if (scopeTab === memberId) setScopeTab('all');
      toast.success('Member removed');
      await cache.invalidateQueries({ queryKey: membersKey });
    },
    onError: (error: Error) => {
      setPendingConfirm(null);
      toast.error(error.message);
    },
  });

  useEffect(() => {
    setScopeTab('all');
    setPanel({ kind: 'none' });
    setPendingConfirm(null);
  }, [id]);

  const closePanel = useCallback(() => {
    if (createInspector) {
      closeCreate();
      return;
    }
    setPanel({ kind: 'none' });
  }, [closeCreate, createInspector]);

  const value = tracker.data;
  const members = useMemo(() => roster.data ?? [], [roster.data]);
  const otherMembers = useMemo(() => members.filter(member => member.id !== account.id), [account.id, members]);
  const selectedMember = useMemo(() => otherMembers.find(member => member.id === scopeTab), [otherMembers, scopeTab]);

  // Populate ContextTabs sub-header: All (default), You, and (for owners) each active member.
  const subHeaderNode = useMemo(() => value ? (
    <ContextTabs label="Tracker views">
      <ContextTab active={scopeTab === 'all'} onClick={() => setScopeTab('all')}>All</ContextTab>
      <ContextTab active={scopeTab === 'you'} onClick={() => setScopeTab('you')}>You</ContextTab>
      {isOwner && otherMembers.map(member => (
        <ContextTab
          key={member.id}
          active={scopeTab === member.id}
          onClick={() => setScopeTab(member.id)}
        >
          {member.name}
        </ContextTab>
      ))}
    </ContextTabs>
  ) : null, [isOwner, otherMembers, scopeTab, value]);

  // Destructure stable callbacks & primitives so inspector memo never loops via setSlots.
  const { isPending: isUpdating, variables: updateVars } = update;
  const { isPending: isChecking } = check;
  const { isPending: isAddingMember } = addMember;
  const { isPending: isRemovingMember, variables: removingMemberId } = removeMember;

  // Build active Zone 4 right-side inspector content.
  const inspectorNode = useMemo(() => {
    if (createInspector) return createInspector;
    if (!value) return null;

    if (panel.kind === 'edit' && value.owner) {
      return (
        <SidePanel
          title="Edit tracker"
          description={value.timeZone}
          onClose={closePanel}
          footer={
            <>
              <Button variant="ghost" disabled={isUpdating} onClick={closePanel}>Close</Button>
              <Button
                type="submit"
                form="edit-tracker-form"
                pending={isUpdating && updateVars?.name !== undefined}
                disabled={isUpdating}
              >
                Save name
              </Button>
            </>
          }
        >
          <form
            id="edit-tracker-form"
            className="grid gap-4"
            onSubmit={event => {
              event.preventDefault();
              const nextName = editName.trim();
              if (!nextName) {
                toast.error('Enter a tracker name.');
                return;
              }
              setPendingConfirm({ kind: 'rename', name: nextName });
            }}
          >
            <InputField
              label="Tracker name"
              autoFocus
              required
              maxLength={MAX_TRACKER_NAME_LENGTH}
              value={editName}
              onChange={event => setEditName(event.target.value)}
            />
          </form>
          <div className="grid gap-2 border-t border-border pt-4">
            <h3 className="text-[13px] font-semibold text-text">Status</h3>
            <p className="text-[12.5px] text-text-muted">
              {value.archived
                ? 'Archived trackers retain history and are read-only.'
                : 'Archiving hides this tracker from the active list while retaining all check-in history.'}
            </p>
            <div>
              <Button
                variant="secondary"
                pending={isUpdating && updateVars?.archived !== undefined}
                disabled={isUpdating}
                onClick={() => setPendingConfirm({ kind: 'archive', archived: !value.archived })}
              >
                {value.archived ? 'Restore' : 'Archive'}
              </Button>
            </div>
          </div>
        </SidePanel>
      );
    }

    if (panel.kind === 'members' && value.owner) {
      const submitMember = (event: FormEvent) => {
        event.preventDefault();
        const trimmed = memberEmail.trim();
        if (!trimmed) {
          toast.error('Enter an admitted account email.');
          return;
        }
        setPendingConfirm({ kind: 'addMember', email: trimmed });
      };
      return (
        <SidePanel
          title="Members"
          description={value.name}
          badge={<TagChip className="px-1.5 py-0 text-[11px] tabular-nums">{members.length}</TagChip>}
          onClose={closePanel}
        >
          {!value.archived && (
            <form className="grid gap-2" onSubmit={submitMember}>
              <InputField
                label="Admitted account email"
                placeholder="name@gmail.com"
                type="email"
                value={memberEmail}
                onChange={event => setMemberEmail(event.target.value)}
                required
              />
              <Button type="submit" pending={isAddingMember} className="justify-self-end">
                Add member
              </Button>
            </form>
          )}
          <div className="grid gap-2 border-t border-border pt-4">
            <h3 className="text-[13px] font-semibold text-text">Roster</h3>
            {rosterPending && <Skeleton rows={2} label="Loading members" />}
            {rosterError && !accessLost(rosterError) && (
              <Button variant="secondary" className="justify-self-start" onClick={() => void refetchRoster()}>
                Retry loading members
              </Button>
            )}
            {!accessLost(rosterError) && members.length > 0 && (
              <ul className="list-none divide-y divide-border">
                {members.map(member => (
                  <li key={member.id} className="flex items-center justify-between gap-2 py-2.5">
                    <span className="inline-flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="inline-grid size-7 shrink-0 place-items-center rounded-full border border-border bg-muted text-[11px] font-semibold text-text"
                      >
                        {actorInitials(member.name || member.email)}
                      </span>
                      <span className="grid min-w-0">
                        <span className="truncate text-[13px]/4 font-medium text-text">{member.name}</span>
                        <span className="truncate text-[12px]/4 text-text-muted">{member.email}</span>
                      </span>
                    </span>
                    {member.id !== account.id && !value.archived && (
                      <Button
                        variant="secondary"
                        className="h-8 min-h-8 rounded-[7px] px-2.5 py-1 text-[12px]"
                        pending={isRemovingMember && removingMemberId === member.id}
                        disabled={isRemovingMember}
                        onClick={() => setPendingConfirm({ kind: 'removeMember', member })}
                      >
                        Remove
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SidePanel>
      );
    }

    if (panel.kind === 'day' && heatmap.data) {
      const data = heatmap.data;
      const allDays = dates(data);
      const selectedDate = allDays.includes(panel.date) ? panel.date : data.today;
      const isComplete = data.days.includes(selectedDate);
      return (
        <SidePanel
          title="Day details"
          description={formatDayHeading(selectedDate)}
          badge={
            <Badge variant="secondary" className="h-5 rounded-[5px] border border-border bg-muted px-1.5 py-0 text-[11px] font-medium text-text">
              {isComplete ? 'Complete' : 'Incomplete'}
            </Badge>
          }
          onClose={closePanel}
          footer={
            !value.archived ? (
              <Button
                pending={isChecking}
                onClick={() => setPendingConfirm({ kind: 'checkin', date: selectedDate, complete: !isComplete })}
              >
                {isComplete ? 'Undo check-in' : 'Check in'}
              </Button>
            ) : undefined
          }
        >
          <InputField
            label="Selected date"
            type="date"
            value={selectedDate}
            min={data.start}
            max={data.today}
            onChange={event => {
              if (allDays.includes(event.target.value)) {
                setPanel({ kind: 'day', date: event.target.value });
              }
            }}
          />
          <div className="grid grid-cols-2 gap-2.5">
            <CompactCard className="p-3">
              <div className="text-[11.5px] text-text-muted">Status</div>
              <div className="mt-1 text-[14px] font-semibold text-text">
                {isComplete ? 'Completed' : 'Missed / open'}
              </div>
            </CompactCard>
            <CompactCard className="p-3">
              <div className="text-[11.5px] text-text-muted">Current streak</div>
              <div className="mt-1 text-[14px] font-semibold text-text tabular-nums">
                {data.current} {data.current === 1 ? 'day' : 'days'}
              </div>
            </CompactCard>
          </div>
          <div className="grid gap-1 border-t border-border pt-4 text-[12.5px] text-text-muted">
            <div className="flex items-center justify-between gap-2">
              <span>Tracker</span>
              <span className="font-medium text-text">{value.name}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>Time zone</span>
              <span className="font-mono text-[12px] text-text">{data.timeZone}</span>
            </div>
          </div>
        </SidePanel>
      );
    }

    return null;
  }, [account.id, closePanel, createInspector, editName, heatmap.data, isAddingMember, isChecking, isRemovingMember, isUpdating, memberEmail, members, panel, refetchRoster, removingMemberId, rosterError, rosterPending, updateVars, value]);

  const inspectorLabel = createInspector
    ? 'New tracker'
    : panel.kind === 'edit'
      ? 'Edit tracker'
      : panel.kind === 'members'
        ? 'Members'
        : 'Day details';

  useEffect(() => {
    setSlots({
      headerTitle: value?.name ?? 'Consistency Tracker',
      subHeader: subHeaderNode,
      inspector: inspectorNode,
      inspectorLabel,
      onCloseInspector: inspectorNode ? closePanel : null,
    });
  }, [closePanel, inspectorLabel, inspectorNode, setSlots, subHeaderNode, value?.name]);

  if (accessLost(tracker.error) || accessLost(heatmap.error) || accessLost(check.error)) {
    return (
      <Panel title="Tracker unavailable">
        <Button asChild variant="ghost" className="justify-self-start">
          <Link to={TOOL_PATH}>Return to trackers</Link>
        </Button>
      </Panel>
    );
  }
  if (tracker.isPending) return <Panel title="Tracker"><Skeleton /></Panel>;
  if (!value) {
    return (
      <Panel title="Tracker unavailable">
        <Button variant="secondary" className="justify-self-start" onClick={() => void tracker.refetch()}>Retry</Button>
      </Panel>
    );
  }

  return (
    <>
      {/* Main view header with all primary actions top-right */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid min-w-0 flex-1 basis-[200px] gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1>{value.name}</h1>
            {value.archived && <TagChip>Archived</TagChip>}
            <TagChip>{value.timeZone}</TagChip>
          </div>
          <p className="text-[13px] text-text-muted">
            Click any day on the heatmap to inspect details and check in.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {value.owner && (
            <>
              <Button
                variant="secondary"
                className="px-3"
                onClick={() => {
                  addMember.reset();
                  removeMember.reset();
                  setPanel({ kind: 'members' });
                }}
              >
                <Users className="size-4" aria-hidden="true" />
                Members
              </Button>
              <Button
                variant="secondary"
                className="px-3"
                onClick={() => {
                  update.reset();
                  setEditName(value.name);
                  setPanel({ kind: 'edit' });
                }}
              >
                <Pencil className="size-4" aria-hidden="true" />
                Edit
              </Button>
            </>
          )}
          <Button className="px-3" onClick={onCreate}>
            <Plus className="size-4" aria-hidden="true" />
            New tracker
          </Button>
          {value.owner && (
            <ActionMenu
              label="Tracker actions"
              trigger={({ toggle, ...aria }) => (
                <Button variant="secondary" className="w-10 px-0" aria-label="More tracker actions" onClick={toggle} {...aria}>
                  <MoreHorizontal className="size-4" aria-hidden="true" />
                </Button>
              )}
            >
              <ActionMenuGroup>
                <ActionMenuItem
                  icon={<Users />}
                  onSelect={() => {
                    addMember.reset();
                    removeMember.reset();
                    setPanel({ kind: 'members' });
                  }}
                >
                  Members
                </ActionMenuItem>
                <ActionMenuItem
                  icon={<Pencil />}
                  onSelect={() => {
                    update.reset();
                    setEditName(value.name);
                    setPanel({ kind: 'edit' });
                  }}
                >
                  Rename
                </ActionMenuItem>
                {heatmap.data && (
                  <ActionMenuItem
                    icon={<CalendarIcon />}
                    onSelect={() => setPanel({ kind: 'day', date: heatmap.data.today })}
                  >
                    Inspect today
                  </ActionMenuItem>
                )}
              </ActionMenuGroup>
              <ActionMenuSeparator />
              {value.archived ? (
                <ActionMenuGroup>
                  <ActionMenuItem
                    icon={<RotateCcw />}
                    onSelect={() => setPendingConfirm({ kind: 'archive', archived: false })}
                  >
                    Restore tracker
                  </ActionMenuItem>
                </ActionMenuGroup>
              ) : (
                <HoldToDeleteItem
                  label="Hold to archive"
                  onComplete={() => setPendingConfirm({ kind: 'archive', archived: true })}
                />
              )}
            </ActionMenu>
          )}
        </div>
      </div>

      {/* Selected member view (owner viewing another member tab) */}
      {selectedMember ? (
        <Panel title={selectedMember.name}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-3">
              <span
                aria-hidden="true"
                className="inline-grid size-10 shrink-0 place-items-center rounded-full border border-border bg-muted text-[13px] font-semibold text-text"
              >
                {actorInitials(selectedMember.name || selectedMember.email)}
              </span>
              <div className="grid gap-0.5">
                <span className="text-[13.5px] font-medium text-text">{selectedMember.name}</span>
                <span className="text-[12.5px] text-text-muted">{selectedMember.email}</span>
              </div>
            </div>
            {!value.archived && (
              <Button
                variant="secondary"
                pending={removeMember.isPending && removeMember.variables === selectedMember.id}
                onClick={() => setPendingConfirm({ kind: 'removeMember', member: selectedMember })}
              >
                Remove
              </Button>
            )}
          </div>
          <p className="border-t border-border pt-3 text-[13px] text-text-muted">
            Individual check-in histories are private per member in this workspace. Only {selectedMember.name} can view and update their own heatmap.
          </p>
        </Panel>
      ) : (
        <>
          {/* Compact 3-stat strip */}
          {heatmap.data && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <CompactCard>
                <div className="text-[12px] font-medium text-text-muted">Current streak</div>
                <div className="mt-1 text-[22px]/7 font-semibold tracking-[-0.02em] text-text tabular-nums">
                  {heatmap.data.current}
                </div>
              </CompactCard>
              <CompactCard>
                <div className="text-[12px] font-medium text-text-muted">Longest in 12 months</div>
                <div className="mt-1 text-[22px]/7 font-semibold tracking-[-0.02em] text-text tabular-nums">
                  {heatmap.data.longest}
                </div>
              </CompactCard>
              <CompactCard>
                <div className="text-[12px] font-medium text-text-muted">Completed days</div>
                <div className="mt-1 text-[22px]/7 font-semibold tracking-[-0.02em] text-text tabular-nums">
                  {heatmap.data.completed}
                </div>
              </CompactCard>
            </div>
          )}

          {/* Heatmap card */}
          <Panel title="Your heatmap" refreshing={Boolean(heatmap.data && heatmap.isFetching)}>
            {heatmap.isPending && (
              <div className="grid gap-4" role="status" aria-label="Loading heatmap">
                <SkeletonBlock className="h-[50px] w-full max-w-[320px] rounded-lg" />
                <SkeletonBlock className="h-[122px] bg-transparent bg-[radial-gradient(circle,var(--color-skeleton)_6px,transparent_7px)] bg-size-[18px_18px]" />
                <SkeletonBlock className="h-9 w-full max-w-[220px] rounded-lg" />
              </div>
            )}
            {heatmap.error && !accessLost(heatmap.error) && (
              <Button variant="secondary" className="justify-self-start" onClick={() => void heatmap.refetch()}>
                Retry loading heatmap
              </Button>
            )}
            {heatmap.data && (
              <Calendar
                key={value.id}
                data={heatmap.data}
                selectedDate={panel.kind === 'day' ? panel.date : heatmap.data.today}
                onSelectDay={date => setPanel({ kind: 'day', date })}
              />
            )}
          </Panel>
        </>
      )}

      {/* Mandatory CRUD Confirmation Dialog */}
      <ConfirmDialog
        open={pendingConfirm !== null}
        onClose={() => setPendingConfirm(null)}
        pending={isUpdating || isChecking || isAddingMember || isRemovingMember}
        tone={
          pendingConfirm?.kind === 'removeMember'
          || (pendingConfirm?.kind === 'archive' && pendingConfirm.archived)
          || (pendingConfirm?.kind === 'checkin' && !pendingConfirm.complete)
            ? 'destructive'
            : 'positive'
        }
        title={
          pendingConfirm?.kind === 'rename'
            ? 'Save tracker name?'
            : pendingConfirm?.kind === 'archive'
              ? (pendingConfirm.archived ? 'Archive tracker?' : 'Restore tracker?')
              : pendingConfirm?.kind === 'checkin'
                ? (pendingConfirm.complete ? 'Mark day complete?' : 'Undo check-in?')
                : pendingConfirm?.kind === 'addMember'
                  ? 'Add member?'
                  : pendingConfirm?.kind === 'removeMember'
                    ? 'Remove member?'
                    : ''
        }
        description={
          pendingConfirm?.kind === 'rename' ? (
            <>Rename <strong>{value.name}</strong> to <strong>{pendingConfirm.name}</strong>?</>
          ) : pendingConfirm?.kind === 'archive' ? (
            pendingConfirm.archived
              ? <>Archive <strong>{value.name}</strong>? It will become read-only and move to Archived.</>
              : <>Restore <strong>{value.name}</strong> back to Active trackers?</>
          ) : pendingConfirm?.kind === 'checkin' ? (
            pendingConfirm.complete
              ? <>Record a completed check-in for <strong className="font-mono text-[12.5px]">{pendingConfirm.date}</strong>?</>
              : <>Remove the completed check-in for <strong className="font-mono text-[12.5px]">{pendingConfirm.date}</strong>?</>
          ) : pendingConfirm?.kind === 'addMember' ? (
            <>Give <strong>{pendingConfirm.email}</strong> access to <strong>{value.name}</strong>?</>
          ) : pendingConfirm?.kind === 'removeMember' ? (
            <>Remove <strong>{pendingConfirm.member.name}</strong> ({pendingConfirm.member.email}) from <strong>{value.name}</strong>?</>
          ) : ''
        }
        confirmLabel={
          pendingConfirm?.kind === 'rename'
            ? 'Save name'
            : pendingConfirm?.kind === 'archive'
              ? (pendingConfirm.archived ? 'Archive' : 'Restore')
              : pendingConfirm?.kind === 'checkin'
                ? (pendingConfirm.complete ? 'Check in' : 'Undo check-in')
                : pendingConfirm?.kind === 'addMember'
                  ? 'Add member'
                  : pendingConfirm?.kind === 'removeMember'
                    ? 'Remove member'
                    : 'Confirm'
        }
        onConfirm={() => {
          if (!pendingConfirm) return;
          if (pendingConfirm.kind === 'rename') update.mutate({ name: pendingConfirm.name });
          else if (pendingConfirm.kind === 'archive') update.mutate({ archived: pendingConfirm.archived });
          else if (pendingConfirm.kind === 'checkin') check.mutate({ date: pendingConfirm.date, complete: pendingConfirm.complete });
          else if (pendingConfirm.kind === 'addMember') addMember.mutate(pendingConfirm.email);
          else if (pendingConfirm.kind === 'removeMember') removeMember.mutate(pendingConfirm.member.id);
        }}
      />
    </>
  );
}

function Calendar({
  data,
  selectedDate,
  onSelectDay,
}: {
  data: Heatmap;
  selectedDate: string;
  onSelectDay: (date: string) => void;
}) {
  const days = dates(data);
  const selected = days.includes(selectedDate) ? selectedDate : data.today;
  const completed = new Set(data.days);
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});
  const scroll = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scroll.current) scroll.current.scrollLeft = scroll.current.scrollWidth;
  }, [data.today]);

  const handleKeys = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const shift: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1, Home: -days.length, End: days.length };
    if (!Object.hasOwn(shift, event.key)) return;
    event.preventDefault();
    const date = days[Math.max(0, Math.min(days.length - 1, index + shift[event.key]))];
    onSelectDay(date);
    buttons.current[date]?.focus();
  };

  const columns = Math.ceil(days.length / 7);

  return (
    <div className="grid gap-3">
      <div ref={scroll} className="overflow-x-auto p-1" aria-label="Last 12 months">
        <div
          className="grid w-full grid-flow-col grid-rows-7 gap-[3px]"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(8px, 14px))` }}
          role="group"
          aria-label="Daily check-ins. Use arrow keys to move between dates."
        >
          {days.map((date, index) => (
            <Button
              key={date}
              variant="day"
              data-complete={completed.has(date)}
              tabIndex={selected === date ? 0 : -1}
              aria-pressed={selected === date}
              title={date}
              aria-label={date + (completed.has(date) ? ', complete' : ', incomplete')}
              className="size-auto aspect-square w-full max-w-[14px] rounded-[2px]"
              ref={node => { buttons.current[date] = node; }}
              onKeyDown={event => handleKeys(event, index)}
              onClick={() => onSelectDay(date)}
            />
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-[12px] text-text-muted">
        <div className="inline-flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm border border-border bg-muted" />
            Incomplete
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm border border-primary bg-primary" />
            Complete
          </span>
        </div>
        <Button
          variant="secondary"
          className="h-8 min-h-8 rounded-[7px] px-2.5 py-1 text-[12px]"
          onClick={() => onSelectDay(selected)}
        >
          <CalendarIcon className="size-3.5" aria-hidden="true" />
          Inspect {selected}
        </Button>
      </div>
    </div>
  );
}
