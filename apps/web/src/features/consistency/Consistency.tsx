import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, Route, Routes, useLocation, useNavigate, useParams } from 'react-router';
import { useInfiniteQuery, useMutation, useQueries, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  CalendarOff,
  ChartNoAxesColumnIncreasing,
  ChevronLeft,
  ChevronRight,
  Eye,
  ListTodo,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react';
import {
  api,
  ApiError,
  type Account,
  type DayDetail,
  type DayTask,
  type Heatmap,
  type HeatmapCell,
  type HeatmapMember,
  type Member,
  type Page,
  type TaskItem,
  type Tracker,
  type TrackerItem,
  type Workspace,
} from '@dblue/api-client';
import { MAX_TASK_TITLE_LENGTH, MAX_TRACKER_NAME_LENGTH, QUERY_KEYS, TRACKER_ID } from '@dblue/constants';
import {
  ActionMenu,
  ActionMenuGroup,
  ActionMenuItem,
  ActionMenuSeparator,
  Avatar,
  Badge,
  Button,
  Checkbox,
  CompactCard,
  ConfirmDialog,
  ContextTab,
  ContextTabs,
  Dialog,
  HoldToDeleteItem,
  InputField,
  Label,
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

const HEATMAP_LEVEL_CLASS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-heatmap-0',
  1: 'bg-heatmap-1',
  2: 'bg-heatmap-2',
  3: 'bg-heatmap-3',
  4: 'bg-heatmap-4',
};

const WEEKDAY_ROWS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type Context = { account: Account; policy: Workspace; queue: RequestQueue };
type InspectorState =
  | { kind: 'none' }
  | { kind: 'tasks' }
  | { kind: 'edit' }
  | { kind: 'members' }
  | { kind: 'day'; date: string };

type PendingConfirm =
  | null
  | { kind: 'rename'; name: string }
  | { kind: 'archive'; archived: boolean }
  | { kind: 'addMember'; email: string }
  | { kind: 'removeMember'; member: Member }
  | { kind: 'createTask'; title: string; repeatable: boolean; assignedDate: string }
  | { kind: 'toggleTaskRepeat'; task: { id: string; title: string; repeatable: boolean }; effectiveDate: string }
  | { kind: 'deleteTask'; task: { id: string; title: string } }
  | { kind: 'dayTaskStatus'; date: string; task: DayTask; status: 'done' | 'open' | 'skipped' }
  | { kind: 'dayVisibility'; date: string; visibility: 'private' | 'members' }
  | { kind: 'monthVisibility'; month: string; visibility: Heatmap['monthVisibility'] }
  | { kind: 'completeAll'; date: string; complete: boolean };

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

function formatMonthHeading(month: string) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function mondayOffset(firstDateIso: string) {
  const day = new Date(firstDateIso + 'T00:00:00Z').getUTCDay(); // 0=Sun..6=Sat
  return (day + 6) % 7; // Mon=0..Sun=6
}

function RepeatedBadge() {
  return (
    <Badge
      variant="secondary"
      className="h-[18px] shrink-0 gap-1 rounded-[5px] border border-[#cde8d5] bg-[#eefaf2] px-1.5 py-0 text-[10.5px]/4 font-medium text-[#1b6b3a]"
    >
      <Repeat className="size-2.5" strokeWidth={2} aria-hidden="true" />
      Repeated
    </Badge>
  );
}

function ProgressBar({ percent, level }: { percent: number; level: 0 | 1 | 2 | 3 | 4 }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-heatmap-0" aria-hidden="true">
      <div
        className={`h-full rounded-full transition-[width,background-color] duration-200 motion-reduce:transition-none ${HEATMAP_LEVEL_CLASS[level]}`}
        style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
      />
    </div>
  );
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

  const { mutate: createTracker, reset: resetCreate, isPending: isCreating } = create;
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
            <TopBarButton aria-label="New tracker" className="size-6" onClick={openCreate}>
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
      description="Create a monthly task & consistency tracker."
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
          <p className="text-[12px] text-text-muted">Locked on creation so travel does not shift past days.</p>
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
          <p className="text-text-muted">Manage per-member tasks, repeatable routines, and monthly green heatmaps.</p>
        </div>
        <Button onClick={onCreate}>
          <Plus className="size-4" aria-hidden="true" />
          New tracker
        </Button>
      </div>
      <Panel title={archived ? 'Archived trackers' : 'Select a tracker'}>
        <p className="text-text-muted">
          {count > 0
            ? 'Choose a tracker from the sidebar to manage your tasks and monthly heatmap.'
            : 'No trackers yet. Click New tracker to start tracking your daily tasks.'}
        </p>
      </Panel>
    </>
  );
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
  const [month, setMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [panel, setPanel] = useState<InspectorState>({ kind: 'none' });
  const [modalDate, setModalDate] = useState<string | null>(null);
  const [modalMemberId, setModalMemberId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const [editName, setEditName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskRepeatable, setNewTaskRepeatable] = useState(false);
  const [modalTaskTitle, setModalTaskTitle] = useState('');
  const [modalTaskRepeatable, setModalTaskRepeatable] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);

  const viewingAll = scopeTab === 'all';
  const viewingSelf = scopeTab === 'all' || scopeTab === 'you';
  const targetMemberId = viewingSelf ? account.id : scopeTab;
  const modalEffectiveMemberId = modalMemberId ?? targetMemberId;
  const modalViewingSelf = modalEffectiveMemberId === account.id;

  const trackerKey = [QUERY_KEYS.TRACKER, account.id, id];
  const heatmapKey = [QUERY_KEYS.HEATMAP, account.id, id, month, targetMemberId];
  const tasksKey = [QUERY_KEYS.TASKS, account.id, id];
  const membersKey = [QUERY_KEYS.MEMBERS, account.id, id];

  const tracker = useQuery({
    queryKey: trackerKey,
    enabled: Boolean(id),
    staleTime: policy.trackerStaleMs,
    gcTime: policy.retentionMs,
    queryFn: ({ signal }) => queue.run(() => api<Tracker>('/trackers/' + id, { signal }), signal, 2),
  });
  const isOwner = Boolean(tracker.data?.owner);

  const heatmap = useQuery({
    queryKey: heatmapKey,
    enabled: Boolean(id),
    staleTime: viewingSelf ? policy.trackerStaleMs : 0,
    gcTime: policy.retentionMs,
    queryFn: ({ signal }) => {
      const qs = new URLSearchParams({ month });
      if (!viewingSelf) qs.set('memberId', targetMemberId);
      return queue.run(() => api<Heatmap>('/trackers/' + id + '/heatmap?' + qs, { signal }), signal, 1);
    },
  });

  const tasks = useQuery({
    queryKey: tasksKey,
    enabled: Boolean(id),
    staleTime: policy.trackerStaleMs,
    gcTime: policy.retentionMs,
    queryFn: ({ signal }) => queue.run(() => api<TaskItem[]>('/trackers/' + id + '/tasks', { signal }), signal, 1),
  });

  const roster = useQuery({
    queryKey: membersKey,
    enabled: Boolean(id && isOwner),
    staleTime: policy.trackerStaleMs,
    gcTime: policy.retentionMs,
    queryFn: ({ signal }) => queue.run(() => api<Member[]>('/trackers/' + id + '/members', { signal }), signal),
  });

  const heatmapRoster = useQuery({
    queryKey: [...membersKey, QUERY_KEYS.HEATMAP, month],
    enabled: Boolean(id && tracker.data),
    gcTime: policy.retentionMs,
    queryFn: ({ signal }) => {
      const qs = new URLSearchParams({ month });
      return queue.run(() => api<HeatmapMember[]>(`/trackers/${id}/heatmap/members?${qs}`, { signal }), signal, 2);
    },
  });

  const activeDayDate = modalDate ?? (panel.kind === 'day' ? panel.date : null);
  const activeDayMemberId = modalDate ? modalEffectiveMemberId : targetMemberId;
  const activeDayIsSelf = activeDayMemberId === account.id;
  const dayKey = [QUERY_KEYS.DAY_DETAIL, account.id, id, activeDayDate, activeDayMemberId];
  const dayDetail = useQuery({
    queryKey: dayKey,
    enabled: Boolean(id && activeDayDate),
    staleTime: policy.trackerStaleMs,
    gcTime: policy.retentionMs,
    queryFn: ({ signal }) => {
      const qs = !activeDayIsSelf ? '?memberId=' + encodeURIComponent(activeDayMemberId) : '';
      return queue.run(() => api<DayDetail>(`/trackers/${id}/days/${activeDayDate}${qs}`, { signal }), signal, 2);
    },
  });

  // Sync month to tracker timezone on initial load
  const initialSyncedRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (heatmap.data && initialSyncedRef.current !== id) {
      initialSyncedRef.current = id;
      const trackerMonth = heatmap.data.today.slice(0, 7);
      setMonth(trackerMonth);
      setSelectedDate(heatmap.data.today);
    }
  }, [heatmap.data, id]);

  // Error toast deduping
  const lastTrackerErr = useRef<Error | null>(null);
  const lastHeatmapErr = useRef<Error | null>(null);
  const lastTasksErr = useRef<Error | null>(null);
  const lastRosterErr = useRef<Error | null>(null);
  const lastDayErr = useRef<Error | null>(null);
  const { refetch: refetchTracker } = tracker;
  const { refetch: refetchHeatmap } = heatmap;
  const { refetch: refetchTasks } = tasks;
  const { isPending: rosterPending, error: rosterError, refetch: refetchRoster } = roster;
  const { refetch: refetchDay } = dayDetail;

  useEffect(() => {
    if (tracker.error && !accessLost(tracker.error) && lastTrackerErr.current !== tracker.error) {
      lastTrackerErr.current = tracker.error;
      toast.error(tracker.error.message, { action: { label: 'Retry', onClick: () => void refetchTracker() } });
    } else if (!tracker.error) lastTrackerErr.current = null;
  }, [refetchTracker, tracker.error]);

  useEffect(() => {
    if (heatmap.error && !accessLost(heatmap.error) && lastHeatmapErr.current !== heatmap.error) {
      lastHeatmapErr.current = heatmap.error;
      toast.error(heatmap.error.message, { action: { label: 'Retry', onClick: () => void refetchHeatmap() } });
    } else if (!heatmap.error) lastHeatmapErr.current = null;
  }, [heatmap.error, refetchHeatmap]);

  useEffect(() => {
    if (tasks.error && !accessLost(tasks.error) && lastTasksErr.current !== tasks.error) {
      lastTasksErr.current = tasks.error;
      toast.error(tasks.error.message, { action: { label: 'Retry', onClick: () => void refetchTasks() } });
    } else if (!tasks.error) lastTasksErr.current = null;
  }, [refetchTasks, tasks.error]);

  useEffect(() => {
    if (rosterError && !accessLost(rosterError) && lastRosterErr.current !== rosterError) {
      lastRosterErr.current = rosterError;
      toast.error(rosterError.message, { action: { label: 'Retry', onClick: () => void refetchRoster() } });
    } else if (!rosterError) lastRosterErr.current = null;
  }, [refetchRoster, rosterError]);

  useEffect(() => {
    if (dayDetail.error && !accessLost(dayDetail.error) && lastDayErr.current !== dayDetail.error) {
      lastDayErr.current = dayDetail.error;
      toast.error(dayDetail.error.message, { action: { label: 'Retry', onClick: () => void refetchDay() } });
    } else if (!dayDetail.error) lastDayErr.current = null;
  }, [dayDetail.error, refetchDay]);

  const invalidateTrackerData = useCallback(async () => {
    await Promise.all([
      cache.invalidateQueries({ queryKey: [QUERY_KEYS.HEATMAP, account.id, id] }),
      cache.invalidateQueries({ queryKey: [QUERY_KEYS.TASKS, account.id, id] }),
      cache.invalidateQueries({ queryKey: [QUERY_KEYS.DAY_DETAIL, account.id, id] }),
    ]);
  }, [account.id, cache, id]);

  const update = useMutation({
    mutationFn: (body: { name?: string; archived?: boolean }) => api<Tracker>('/trackers/' + id, { method: 'PATCH', body }),
    onSuccess: async (value, body) => {
      setPendingConfirm(null);
      cache.setQueryData(trackerKey, value);
      toast.success(
        body.archived === true ? 'Tracker archived' : body.archived === false ? 'Tracker restored' : 'Tracker updated',
      );
      await cache.invalidateQueries({ queryKey: [QUERY_KEYS.TRACKERS, account.id] });
    },
    onError: (error: Error) => { setPendingConfirm(null); toast.error(error.message); },
  });

  const addMember = useMutation({
    mutationFn: (email: string) => api('/trackers/' + id + '/members', { method: 'POST', body: { email } }),
    onSuccess: async () => {
      setPendingConfirm(null);
      setMemberEmail('');
      toast.success('Member added');
      await cache.invalidateQueries({ queryKey: membersKey });
    },
    onError: (error: Error) => { setPendingConfirm(null); toast.error(error.message); },
  });

  const removeMember = useMutation({
    mutationFn: (memberId: string) => api('/trackers/' + id + '/members/' + memberId, { method: 'DELETE' }),
    onSuccess: async (_, memberId) => {
      setPendingConfirm(null);
      if (scopeTab === memberId) setScopeTab('all');
      toast.success('Member removed');
      await cache.invalidateQueries({ queryKey: membersKey });
    },
    onError: (error: Error) => { setPendingConfirm(null); toast.error(error.message); },
  });

  const createTask = useMutation({
    mutationFn: (body: { title: string; repeatable: boolean; assignedDate: string }) =>
      api<TaskItem>('/trackers/' + id + '/tasks', { method: 'POST', body }),
    onSuccess: async () => {
      setPendingConfirm(null);
      setNewTaskTitle('');
      setNewTaskRepeatable(false);
      setModalTaskTitle('');
      setModalTaskRepeatable(false);
      toast.success('Task added');
      await invalidateTrackerData();
    },
    onError: (error: Error) => { setPendingConfirm(null); toast.error(error.message); },
  });

  const editTask = useMutation({
    mutationFn: (input: { taskId: string; repeatable: boolean; effectiveDate: string }) =>
      api<TaskItem>(`/trackers/${id}/tasks/${input.taskId}`, {
        method: 'PATCH',
        body: { repeatable: input.repeatable, effectiveDate: input.effectiveDate },
      }),
    onSuccess: async (_, input) => {
      setPendingConfirm(null);
      toast.success(input.repeatable ? 'Repeat turned on' : 'Repeat turned off');
      await invalidateTrackerData();
    },
    onError: (error: Error) => { setPendingConfirm(null); toast.error(error.message); },
  });

  const deleteTask = useMutation({
    mutationFn: (taskId: string) => api(`/trackers/${id}/tasks/${taskId}`, { method: 'DELETE' }),
    onSuccess: async () => {
      setPendingConfirm(null);
      toast.success('Task deleted');
      await invalidateTrackerData();
    },
    onError: (error: Error) => { setPendingConfirm(null); toast.error(error.message); },
  });

  const setDayTask = useMutation({
    mutationFn: (input: { date: string; taskId: string; status: 'done' | 'open' | 'skipped' }) =>
      api(`/trackers/${id}/days/${input.date}/tasks/${input.taskId}`, {
        method: 'PUT',
        body: { status: input.status },
      }),
    onSuccess: async (_, input) => {
      setPendingConfirm(null);
      toast.success(
        input.status === 'done'
          ? 'Task completed'
          : input.status === 'skipped'
            ? 'Removed for this day only'
            : 'Task unchecked',
      );
      await invalidateTrackerData();
    },
    onError: (error: Error) => { setPendingConfirm(null); toast.error(error.message); },
  });

  const setVisibility = useMutation({
    mutationFn: (input: { date: string; visibility: 'private' | 'members' }) =>
      api(`/trackers/${id}/days/${input.date}/visibility`, {
        method: 'PUT',
        body: { visibility: input.visibility },
      }),
    onSuccess: async (_, input) => {
      setPendingConfirm(null);
      toast.success(input.visibility === 'members' ? 'Day shared with members' : 'Day set to private');
      await invalidateTrackerData();
    },
    onError: (error: Error) => { setPendingConfirm(null); toast.error(error.message); },
  });

  const setMonthVisibility = useMutation({
    mutationFn: (input: { month: string; visibility: Heatmap['monthVisibility'] }) =>
      api(`/trackers/${id}/months/${input.month}/visibility`, {
        method: 'PUT',
        body: { visibility: input.visibility },
      }),
    onSuccess: async (_, input) => {
      setPendingConfirm(null);
      toast.success(input.visibility === 'members' ? 'Month shared with members' : 'Month set to private');
      await invalidateTrackerData();
    },
    onError: (error: Error) => { setPendingConfirm(null); toast.error(error.message); },
  });

  const completeAll = useMutation({
    mutationFn: (input: { date: string; complete: boolean }) =>
      api(`/trackers/${id}/days/${input.date}/complete-all`, {
        method: 'PUT',
        body: { complete: input.complete },
      }),
    onSuccess: async (_, input) => {
      setPendingConfirm(null);
      toast.success(input.complete ? 'All tasks completed' : 'Day reset');
      await invalidateTrackerData();
    },
    onError: (error: Error) => { setPendingConfirm(null); toast.error(error.message); },
  });

  useEffect(() => {
    setScopeTab('all');
    setPanel({ kind: 'none' });
    setModalDate(null);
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
  const otherMembers = useMemo(() => heatmapRoster.data ?? [], [heatmapRoster.data]);
  const selectedMember = useMemo(() => otherMembers.find(member => member.id === scopeTab), [otherMembers, scopeTab]);
  const managedMember = members.find(member => member.id === scopeTab);
  const modalMember = useMemo(() => otherMembers.find(member => member.id === modalEffectiveMemberId), [modalEffectiveMemberId, otherMembers]);
  const taskItems = useMemo(() => tasks.data ?? [], [tasks.data]);
  const todayIso = heatmap.data?.today ?? new Date().toISOString().slice(0, 10);
  const currentMonthIso = todayIso.slice(0, 7);

  // Fetch every other active member's monthly heatmap when viewing the "All" grid
  const memberHeatmaps = useQueries({
    queries: otherMembers.map(member => ({
      queryKey: [QUERY_KEYS.HEATMAP, account.id, id, month, member.id],
      enabled: Boolean(id && viewingAll && !heatmapRoster.isError),
      gcTime: policy.retentionMs,
      queryFn: ({ signal }: { signal: AbortSignal }) => {
        const qs = new URLSearchParams({ month, memberId: member.id });
        return queue.run(() => api<Heatmap>('/trackers/' + id + '/heatmap?' + qs, { signal }), signal, 1);
      },
    })),
  });

  useEffect(() => {
    if (!viewingSelf && heatmapRoster.isSuccess && !selectedMember) {
      setScopeTab('all');
    }
  }, [heatmapRoster.isSuccess, selectedMember, viewingSelf]);

  const openDayModal = useCallback((date: string, memberId?: string) => {
    setSelectedDate(date);
    setModalMemberId(memberId ?? null);
    setModalDate(date);
    setModalTaskTitle('');
    setModalTaskRepeatable(false);
  }, []);

  const subHeaderNode = useMemo(() => value ? (
    <ContextTabs label="Tracker views">
      <ContextTab active={scopeTab === 'all'} onClick={() => setScopeTab('all')}>All</ContextTab>
      <ContextTab active={scopeTab === 'you'} onClick={() => setScopeTab('you')}>You</ContextTab>
      {otherMembers.map(member => (
        <ContextTab key={member.id} active={scopeTab === member.id} onClick={() => setScopeTab(member.id)}>
          {member.name}
        </ContextTab>
      ))}
    </ContextTabs>
  ) : null, [otherMembers, scopeTab, value]);

  const { isPending: isUpdating, variables: updateVars } = update;
  const { isPending: isAddingMember } = addMember;
  const { isPending: isRemovingMember, variables: removingMemberId } = removeMember;
  const { isPending: isCreatingTask } = createTask;
  const { isPending: isEditingTask } = editTask;
  const { isPending: isDeletingTask } = deleteTask;
  const { isPending: isSettingDayTask } = setDayTask;
  const { isPending: isSettingVisibility } = setVisibility;
  const { isPending: isCompletingAll } = completeAll;

  const anyMutating =
    isUpdating || isAddingMember || isRemovingMember || isCreatingTask || isEditingTask ||
    isDeletingTask || isSettingDayTask || isSettingVisibility || setMonthVisibility.isPending || isCompletingAll;

  const inspectorNode = useMemo(() => {
    if (createInspector) return createInspector;
    if (!value) return null;

    if (panel.kind === 'tasks') {
      const repeated = taskItems.filter(item => item.repeatable);
      const oneOff = taskItems.filter(item => !item.repeatable);
      return (
        <SidePanel
          title="My tasks"
          description="Repeatable tasks stay on top. Manage your own set."
          badge={<TagChip className="px-1.5 py-0 text-[11px] tabular-nums">{taskItems.length}</TagChip>}
          onClose={closePanel}
        >
          {!value.archived && (
            <form
              className="grid gap-2.5 border-b border-border pb-4"
              onSubmit={event => {
                event.preventDefault();
                const trimmed = newTaskTitle.trim();
                if (!trimmed) {
                  toast.error('Enter a task title.');
                  return;
                }
                setPendingConfirm({ kind: 'createTask', title: trimmed, repeatable: newTaskRepeatable, assignedDate: todayIso });
              }}
            >
              <InputField
                label="New task"
                placeholder="e.g. Read 20 pages"
                maxLength={MAX_TASK_TITLE_LENGTH}
                value={newTaskTitle}
                onChange={event => setNewTaskTitle(event.target.value)}
                required
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="sidebar-task-repeat"
                    checked={newTaskRepeatable}
                    onCheckedChange={checked => setNewTaskRepeatable(checked === true)}
                  />
                  <Label htmlFor="sidebar-task-repeat" className="cursor-pointer text-[12.5px] font-medium text-text-secondary">
                    Repeat daily
                  </Label>
                </div>
                <Button type="submit" pending={isCreatingTask} className="h-9 min-h-9 px-3 text-[13px]">
                  <Plus className="size-3.5" aria-hidden="true" />
                  Add
                </Button>
              </div>
            </form>
          )}

          {tasks.isPending && <Skeleton rows={3} label="Loading tasks" />}
          {tasks.isSuccess && taskItems.length === 0 && (
            <p className="text-[12.5px] text-text-muted">No tasks yet. Add your first task above to light up your monthly heatmap.</p>
          )}

          {repeated.length > 0 && (
            <div className="grid gap-1.5">
              <div className="text-[11px] font-medium tracking-[0.04em] text-text-muted uppercase">Repeatable</div>
              <ul className="list-none divide-y divide-border rounded-[10px] border border-border bg-surface">
                {repeated.map(task => (
                  <li key={task.id} className="grid gap-2 px-3 py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="grid min-w-0 gap-1">
                        <span className={`truncate text-[13px]/4 font-medium ${task.doneToday ? 'text-text-muted line-through' : 'text-text'}`}>
                          {task.title}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <RepeatedBadge />
                          {task.repeatStartedOn && (
                            <span className="text-[11px] text-text-muted tabular-nums">Since {task.repeatStartedOn}</span>
                          )}
                        </div>
                      </div>
                      {!value.archived && (
                        <TopBarButton
                          aria-label={`Delete ${task.title}`}
                          className="size-7 text-text-muted hover:text-menu-danger-fg"
                          onClick={() => setPendingConfirm({ kind: 'deleteTask', task })}
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </TopBarButton>
                      )}
                    </div>
                    {!value.archived && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          className="h-7 min-h-7 rounded-[7px] px-2 py-0 text-[11.5px]"
                          onClick={() => setPendingConfirm({ kind: 'toggleTaskRepeat', task, effectiveDate: todayIso })}
                        >
                          Turn off repeat
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {oneOff.length > 0 && (
            <div className="grid gap-1.5">
              <div className="text-[11px] font-medium tracking-[0.04em] text-text-muted uppercase">Assigned tasks</div>
              <ul className="list-none divide-y divide-border rounded-[10px] border border-border bg-surface">
                {oneOff.map(task => {
                  const completed = Boolean(task.completedDate);
                  return (
                    <li key={task.id} className={`grid gap-1.5 px-3 py-2.5 ${completed ? 'bg-muted' : ''}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="grid min-w-0 gap-0.5">
                          <span className={`truncate text-[13px]/4 font-medium ${completed ? 'text-text-muted line-through' : 'text-text'}`}>
                            {task.title}
                          </span>
                          <span className="text-[11px] text-text-muted tabular-nums">
                            {completed
                              ? `Completed ${task.completedDate}`
                              : task.wasRepeatable && task.repeatEndedOn
                                ? `Repeat ended ${task.repeatEndedOn}`
                                : `Assigned ${task.assignedDate}`}
                          </span>
                        </div>
                        {!value.archived && (
                          <TopBarButton
                            aria-label={`Delete ${task.title}`}
                            className="size-7 text-text-muted hover:text-menu-danger-fg"
                            onClick={() => setPendingConfirm({ kind: 'deleteTask', task })}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </TopBarButton>
                        )}
                      </div>
                      {!value.archived && !completed && (
                        <div>
                          <Button
                            variant="secondary"
                            className="h-7 min-h-7 rounded-[7px] px-2 py-0 text-[11.5px]"
                            onClick={() => setPendingConfirm({ kind: 'toggleTaskRepeat', task, effectiveDate: todayIso })}
                          >
                            <Repeat className="size-3" aria-hidden="true" />
                            Make repeatable
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </SidePanel>
      );
    }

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
              if (!nextName) { toast.error('Enter a tracker name.'); return; }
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
                : 'Archiving hides this tracker from the active list while retaining all task history.'}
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
        if (!trimmed) { toast.error('Enter an admitted account email.'); return; }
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
                      <Avatar src={member.avatarUrl} name={member.name || member.email} size="sm" />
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

    if (panel.kind === 'day') {
      const detail = dayDetail.data;
      return (
        <SidePanel
          title="Day details"
          description={formatDayHeading(panel.date)}
          badge={detail && !detail.locked ? (
            <Badge variant="secondary" className="h-5 gap-1 rounded-[5px] border border-border bg-muted px-1.5 py-0 text-[11px] font-medium text-text">
              {detail.visibility === 'members' ? <Eye className="size-3" aria-hidden="true" /> : <Lock className="size-3" aria-hidden="true" />}
              {detail.visibility === 'members' ? 'Shared' : 'Private'}
            </Badge>
          ) : undefined}
          onClose={closePanel}
          footer={
            <Button onClick={() => openDayModal(panel.date)}>
              Manage day tasks
            </Button>
          }
        >
          {dayDetail.isPending && <Skeleton rows={3} label="Loading day details" />}
          {detail?.locked && (
            <div className="grid place-items-center gap-2 rounded-[12px] border border-border bg-muted/50 px-4 py-6 text-center">
              <Lock className="size-5 text-text-muted" aria-hidden="true" />
              <p className="text-[13px] font-medium text-text">This day is private</p>
              <p className="text-[12px] text-text-muted">Only this member can view tasks for {panel.date}.</p>
            </div>
          )}
          {detail && !detail.locked && (
            <>
              <div className="grid gap-2">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-medium text-text">Task progress</span>
                  <span className="font-semibold text-text tabular-nums">
                    {detail.completed}/{detail.total} ({detail.percent}%)
                  </span>
                </div>
                <ProgressBar percent={detail.percent} level={detail.level} />
              </div>

              {detail.tasks.length === 0 ? (
                <p className="text-[12.5px] text-text-muted">No tasks scheduled for this day.</p>
              ) : (
                <ul className="list-none divide-y divide-border rounded-[10px] border border-border bg-surface">
                  {detail.tasks.map(task => (
                    <li key={task.id} className={`flex items-start justify-between gap-2 px-3 py-2.5 ${task.done ? 'bg-muted' : ''}`}>
                      <div className="grid min-w-0 gap-1">
                        <span className={`truncate text-[13px]/4 font-medium ${task.done ? 'text-text-muted line-through' : 'text-text'}`}>
                          {task.title}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {task.repeatable && <RepeatedBadge />}
                          <span className="text-[11px] text-text-muted tabular-nums">
                            {task.done ? (task.completedDate ? `Done ${task.completedDate}` : 'Done') : `Assigned ${task.assignedDate}`}
                          </span>
                        </div>
                      </div>
                      <TagChip className="shrink-0 px-1.5 py-0 text-[10.5px]">
                        {task.done ? 'Done' : 'Open'}
                      </TagChip>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </SidePanel>
      );
    }

    return null;
  }, [account.id, closePanel, createInspector, dayDetail.data, dayDetail.isPending, editName, isAddingMember, isCreatingTask, isRemovingMember, isUpdating, memberEmail, members, newTaskRepeatable, newTaskTitle, openDayModal, panel, refetchRoster, removingMemberId, rosterError, rosterPending, taskItems, tasks.isPending, tasks.isSuccess, todayIso, updateVars, value]);

  const inspectorLabel = createInspector
    ? 'New tracker'
    : panel.kind === 'tasks'
      ? 'My tasks'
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

  if (accessLost(tracker.error) || (viewingSelf && accessLost(heatmap.error))) {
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

  const activeModalData = dayDetail.data;
  const activeModalTasks = activeModalData?.tasks ?? [];
  const activeDateValue = selectedDate ?? heatmap.data?.today ?? todayIso;

  return (
    <>
      {/* Main view header with actions pinned top-right */}
      <div className="grid gap-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h1>{value.name}</h1>
            {value.archived && <TagChip>Archived</TagChip>}
            <TagChip>{value.timeZone}</TagChip>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button variant="secondary" className="px-3" onClick={() => setPanel({ kind: 'tasks' })}>
              <ListTodo className="size-4" aria-hidden="true" />
              Tasks
            </Button>
            {value.owner && (
              <>
                <Button
                  variant="secondary"
                  className="px-3"
                  onClick={() => { addMember.reset(); removeMember.reset(); setPanel({ kind: 'members' }); }}
                >
                  <Users className="size-4" aria-hidden="true" />
                  Members
                </Button>
                <Button
                  variant="secondary"
                  className="px-3"
                  onClick={() => { update.reset(); setEditName(value.name); setPanel({ kind: 'edit' }); }}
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
                  <ActionMenuItem icon={<ListTodo />} onSelect={() => setPanel({ kind: 'tasks' })}>
                    My tasks
                  </ActionMenuItem>
                  <ActionMenuItem
                    icon={<Users />}
                    onSelect={() => { addMember.reset(); removeMember.reset(); setPanel({ kind: 'members' }); }}
                  >
                    Members
                  </ActionMenuItem>
                  <ActionMenuItem
                    icon={<Pencil />}
                    onSelect={() => { update.reset(); setEditName(value.name); setPanel({ kind: 'edit' }); }}
                  >
                    Rename
                  </ActionMenuItem>
                  <ActionMenuItem
                    icon={<CalendarIcon />}
                    onSelect={() => openDayModal(todayIso)}
                  >
                    Inspect today
                  </ActionMenuItem>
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
        <p className="text-[13px] text-text-muted">
          {viewingSelf
            ? 'Click any day to check tasks, skip a repeat for that day, or change day visibility.'
            : `Viewing shared progress for ${selectedMember?.name ?? 'member'}. Private days stay locked.`}
        </p>
      </div>

      {/* Selected member metadata banner */}
      {selectedMember && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-border bg-surface px-4 py-3">
          <div className="inline-flex items-center gap-3">
            <Avatar src={selectedMember.avatarUrl} name={selectedMember.name} size="lg" />
            <div className="grid gap-0.5">
              <span className="text-[13.5px] font-medium text-text">{selectedMember.name}</span>
            </div>
          </div>
          {isOwner && managedMember && !value.archived && (
            <Button
              variant="secondary"
              className="h-8 min-h-8 px-2.5 text-[12.5px]"
              pending={isRemovingMember && removingMemberId === selectedMember.id}
              onClick={() => setPendingConfirm({ kind: 'removeMember', member: managedMember })}
            >
              Remove
            </Button>
          )}
        </div>
      )}

      {/* 4-tile monthly KPI strip */}
      {heatmap.data && !accessLost(heatmap.error) && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <CompactCard>
            <div className="text-[12px] font-medium text-text-muted">Completion rate</div>
            <div className="mt-1 text-[22px]/7 font-semibold tracking-[-0.02em] text-text tabular-nums">
              {heatmap.data.rate}%
            </div>
          </CompactCard>
          <CompactCard>
            <div className="text-[12px] font-medium text-text-muted">Tasks completed</div>
            <div className="mt-1 text-[22px]/7 font-semibold tracking-[-0.02em] text-text tabular-nums">
              {heatmap.data.completedTasks}
              <span className="text-[14px] font-normal text-text-muted"> / {heatmap.data.totalTasks}</span>
            </div>
          </CompactCard>
          <CompactCard>
            <div className="text-[12px] font-medium text-text-muted">Perfect days</div>
            <div className="mt-1 text-[22px]/7 font-semibold tracking-[-0.02em] text-text tabular-nums">
              {heatmap.data.perfectDays}
            </div>
          </CompactCard>
          <CompactCard>
            <div className="text-[12px] font-medium text-text-muted">Current streak</div>
            <div className="mt-1 text-[22px]/7 font-semibold tracking-[-0.02em] text-text tabular-nums">
              {heatmap.data.current}
            </div>
          </CompactCard>
        </div>
      )}

      {/* All tab: responsive grid of member heatmap cards OR focused single-member view */}
      {viewingAll ? (
        <div className="grid gap-3">
          {/* Shared month switcher & legend bar for all member cards */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-border bg-surface px-4 py-2.5">
            <div className="inline-flex items-center gap-1.5">
              <Button
                variant="secondary"
                aria-label="Previous month"
                className="size-8 min-h-8 rounded-[7px] p-0"
                onClick={() => setMonth(shiftMonth(month, -1))}
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </Button>
              <span className="min-w-[132px] text-center text-[13.5px] font-semibold text-text">
                {formatMonthHeading(month)}
              </span>
              <Button
                variant="secondary"
                aria-label="Next month"
                disabled={month >= currentMonthIso}
                className="size-8 min-h-8 rounded-[7px] p-0"
                onClick={() => setMonth(shiftMonth(month, 1))}
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
              {month !== currentMonthIso && (
                <Button
                  variant="ghost"
                  className="h-8 min-h-8 rounded-[7px] px-2.5 text-[12px]"
                  onClick={() => setMonth(currentMonthIso)}
                >
                  Today
                </Button>
              )}
            </div>
            <div className="inline-flex flex-wrap items-center gap-3 text-[12px] text-text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span>Less</span>
                {([0, 1, 2, 3, 4] as const).map(level => (
                  <span
                    key={level}
                    aria-hidden="true"
                    className={`size-[11px] rounded-[2px] border border-[rgba(27,31,36,0.08)] ${HEATMAP_LEVEL_CLASS[level]}`}
                  />
                ))}
                <span>More</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span aria-hidden="true" className="size-[5px] rounded-full bg-primary" />
                Shared
              </span>
              <span className="inline-flex items-center gap-1">
                <Lock className="size-3" aria-hidden="true" />
                Private
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Your card */}
            <article
              aria-label={`${account.name} (You) heatmap`}
              className="flex min-w-0 flex-col gap-3 rounded-[12px] border border-border bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar src={account.avatarUrl} name={account.name || account.email} size="md" />
                  <div className="grid min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="truncate text-[13.5px]/5 font-semibold text-text">{account.name}</h2>
                      <TagChip className="px-1.5 py-0 text-[10.5px]">You</TagChip>
                    </div>
                    <span className="truncate text-[12px]/4 text-text-muted">{account.email}</span>
                  </div>
                </div>
                {heatmap.data && (
                  <span className="shrink-0 text-[13px] font-semibold text-text tabular-nums">
                    {heatmap.data.rate}%
                  </span>
                )}
              </div>

              {heatmap.isPending && <SkeletonBlock className="h-[150px] w-full rounded-lg" />}
              {heatmap.error && !accessLost(heatmap.error) && (
                <Button variant="secondary" className="justify-self-start" onClick={() => void heatmap.refetch()}>
                  Retry
                </Button>
              )}
              {heatmap.data && (
                <>
                  <CompactGithubGrid
                    data={heatmap.data}
                    month={month}
                    selectedDate={activeDateValue}
                    onSelectDay={date => openDayModal(date, account.id)}
                  />
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[12px] text-text-muted">
                    <span className="tabular-nums">
                      {heatmap.data.completedTasks}/{heatmap.data.totalTasks} tasks · {heatmap.data.perfectDays} perfect
                    </span>
                    <div className="flex items-center gap-1.5">
                      {!value.archived && (
                        <VisibilityControl label="Month visibility" value={heatmap.data.monthVisibility}
                          onChange={visibility => setPendingConfirm({ kind: 'monthVisibility', month, visibility })} />
                      )}
                      <Button
                        variant="ghost"
                        className="h-7 min-h-7 rounded-[7px] px-2 py-0 text-[12px]"
                        onClick={() => setScopeTab('you')}
                      >
                        Full view
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </article>

            {heatmapRoster.isPending && <SkeletonBlock className="h-[230px] w-full rounded-lg" />}
            {heatmapRoster.isError && !accessLost(heatmapRoster.error) && (
              <Button variant="secondary" className="justify-self-start" onClick={() => void heatmapRoster.refetch()}>
                Retry loading shared cards
              </Button>
            )}
            {!heatmapRoster.isError && otherMembers.map((member, index) => {
              const memberQuery = memberHeatmaps[index];
              if (accessLost(memberQuery?.error ?? null)) return null;
              const mData = memberQuery?.data;
              const sharedCount = mData?.cells.filter(c => !c.locked).length ?? 0;
              return (
                <article
                  key={member.id}
                  aria-label={`${member.name} heatmap`}
                  className="flex min-w-0 flex-col gap-3 rounded-[12px] border border-border bg-surface p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar src={member.avatarUrl} name={member.name} size="md" />
                      <div className="grid min-w-0">
                        <h2 className="truncate text-[13.5px]/5 font-semibold text-text">{member.name}</h2>
                      </div>
                    </div>
                    {mData && (
                      <span className="shrink-0 text-[13px] font-semibold text-text tabular-nums">
                        {sharedCount > 0 ? `${mData.rate}%` : 'Private'}
                      </span>
                    )}
                  </div>

                  {memberQuery?.isPending && <SkeletonBlock className="h-[150px] w-full rounded-lg" />}
                  {memberQuery?.error && (
                    <Button variant="secondary" className="justify-self-start" onClick={() => void memberQuery.refetch()}>
                      Retry
                    </Button>
                  )}
                  {mData && (
                    <>
                      <CompactGithubGrid
                        data={mData}
                        month={month}
                        selectedDate={activeDateValue}
                        onSelectDay={date => openDayModal(date, member.id)}
                      />
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[12px] text-text-muted">
                        <span className="tabular-nums">
                          {sharedCount > 0
                            ? `${sharedCount} shared ${sharedCount === 1 ? 'day' : 'days'} · ${mData.completedTasks}/${mData.totalTasks} tasks`
                            : 'All days currently private'}
                        </span>
                        <Button
                          variant="ghost"
                          className="h-7 min-h-7 rounded-[7px] px-2 py-0 text-[12px]"
                          onClick={() => setScopeTab(member.id)}
                        >
                          Open tab
                        </Button>
                      </div>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        <Panel title={viewingSelf ? 'Your heatmap' : `${selectedMember?.name ?? 'Member'} heatmap`} refreshing={Boolean(heatmap.data && heatmap.isFetching)}>
          {heatmap.isPending && (
            <div className="grid gap-4" role="status" aria-label="Loading heatmap">
              <SkeletonBlock className="h-9 w-full max-w-[260px] rounded-lg" />
              <SkeletonBlock className="h-[180px] w-full rounded-xl" />
            </div>
          )}
          {heatmap.error && !accessLost(heatmap.error) && (
            <Button variant="secondary" className="justify-self-start" onClick={() => void heatmap.refetch()}>
              Retry loading heatmap
            </Button>
          )}
          {!viewingSelf && accessLost(heatmap.error) && <p className="text-sm text-text-muted">This heatmap is unavailable for the selected month.</p>}
          {viewingSelf && !value.archived && heatmap.data && (
            <VisibilityControl label="Month visibility" value={heatmap.data.monthVisibility}
              onChange={visibility => setPendingConfirm({ kind: 'monthVisibility', month, visibility })} />
          )}
          {heatmap.data && !accessLost(heatmap.error) && (
            <MonthlyCalendar
              data={heatmap.data}
              month={month}
              currentMonth={currentMonthIso}
              selectedDate={activeDateValue}
              onChangeMonth={setMonth}
              onSelectDay={date => openDayModal(date, targetMemberId)}
              onInspectDetails={date => {
                setSelectedDate(date);
                setPanel({ kind: 'day', date });
              }}
            />
          )}
        </Panel>
      )}

      {/* Day Modal Dialog (check tasks, skip repeat for day only, add task, toggle visibility) */}
      <Dialog
        open={modalDate !== null}
        onClose={() => {
          if (!anyMutating) {
            setModalDate(null);
            setModalMemberId(null);
          }
        }}
        title={modalDate ? formatDayHeading(modalDate) : ''}
        description={
          activeModalData?.locked
            ? `Private day for ${modalMember?.name ?? 'member'}.`
            : activeModalData
              ? `${modalViewingSelf ? '' : `${modalMember?.name ?? 'Member'} · `}${activeModalData.completed} of ${activeModalData.total} tasks completed · ${activeModalData.percent}%`
              : 'Loading tasks…'
        }
        className="max-w-[520px]"
      >
        {dayDetail.isPending && <Skeleton rows={3} label="Loading day tasks" />}
        {activeModalData?.locked && (
          <div className="grid place-items-center gap-2 rounded-[12px] border border-border bg-muted/50 px-4 py-8 text-center">
            <Lock className="size-5 text-text-muted" aria-hidden="true" />
            <p className="text-[13.5px] font-medium text-text">Private day</p>
            <p className="text-[12.5px] text-text-muted">This member kept {modalDate} private.</p>
          </div>
        )}
        {activeModalData && !activeModalData.locked && modalDate && (
          <>
            <ProgressBar percent={activeModalData.percent} level={activeModalData.level} />

            {/* Per-day visibility + quick bulk actions */}
            {modalViewingSelf && !value.archived && modalDate <= todayIso && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <VisibilityControl label="Day visibility" value={activeModalData.visibility}
                  onChange={visibility => setPendingConfirm({ kind: 'dayVisibility', date: modalDate, visibility })} />

                {activeModalTasks.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    {activeModalData.completed < activeModalData.total && (
                      <Button
                        variant="secondary"
                        className="h-8 min-h-8 rounded-[7px] px-2.5 py-0 text-[12px]"
                        onClick={() => setPendingConfirm({ kind: 'completeAll', date: modalDate, complete: true })}
                      >
                        Complete all
                      </Button>
                    )}
                    {activeModalData.completed > 0 && (
                      <Button
                        variant="ghost"
                        className="h-8 min-h-8 rounded-[7px] px-2.5 py-0 text-[12px]"
                        onClick={() => setPendingConfirm({ kind: 'completeAll', date: modalDate, complete: false })}
                      >
                        Reset day
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Day task checklist (Repeatable first, completed greyed out) */}
            {activeModalTasks.length === 0 ? (
              <div className="rounded-[12px] border border-dashed border-border bg-muted/40 px-4 py-5 text-center text-[13px] text-text-muted">
                No tasks scheduled for {modalDate}. Add one below to start tracking.
              </div>
            ) : (
              <ul className="max-h-[260px] list-none divide-y divide-border overflow-y-auto rounded-[12px] border border-border bg-surface">
                {activeModalTasks.map(task => (
                  <li
                    key={task.id}
                    className={`flex items-start justify-between gap-3 px-3.5 py-3 transition-colors ${task.done ? 'bg-muted' : 'hover:bg-[#fafafb]'}`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <Checkbox
                        id={`modal-task-${task.id}`}
                        checked={task.done}
                        disabled={!modalViewingSelf || value.archived || modalDate > todayIso}
                        onCheckedChange={checked => {
                          if (!modalViewingSelf || value.archived || modalDate > todayIso) return;
                          setPendingConfirm({
                            kind: 'dayTaskStatus',
                            date: modalDate,
                            task,
                            status: checked === true ? 'done' : 'open',
                          });
                        }}
                      />
                      <div className="grid min-w-0 gap-1">
                        <Label
                          htmlFor={`modal-task-${task.id}`}
                          className={`cursor-pointer text-[13.5px]/5 font-medium ${task.done ? 'text-text-muted line-through' : 'text-text'}`}
                        >
                          {task.title}
                        </Label>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {task.repeatable && <RepeatedBadge />}
                          <span className="text-[11.5px] text-text-muted tabular-nums">
                            {task.done
                              ? (task.completedDate ? `Completed ${task.completedDate}` : 'Completed')
                              : `Assigned ${task.assignedDate}`}
                          </span>
                        </div>
                      </div>
                    </div>

                    {modalViewingSelf && !value.archived && modalDate <= todayIso && task.repeatable && (
                      <Button
                        variant="ghost"
                        title="Remove this repeated task for this day only"
                        className="h-8 min-h-8 shrink-0 gap-1 rounded-[7px] px-2 text-[11.5px] text-text-muted hover:text-menu-danger-fg"
                        onClick={() => setPendingConfirm({ kind: 'dayTaskStatus', date: modalDate, task, status: 'skipped' })}
                      >
                        <CalendarOff className="size-3.5" aria-hidden="true" />
                        Skip day
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {/* Add task directly inside the day modal (adds unchecked) */}
            {modalViewingSelf && !value.archived && modalDate <= todayIso && (
              <form
                className="grid gap-2.5 border-t border-border pt-4"
                onSubmit={event => {
                  event.preventDefault();
                  const trimmed = modalTaskTitle.trim();
                  if (!trimmed) { toast.error('Enter a task title.'); return; }
                  setPendingConfirm({ kind: 'createTask', title: trimmed, repeatable: modalTaskRepeatable, assignedDate: modalDate });
                }}
              >
                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <InputField
                      label="Add task for this day"
                      placeholder="New unchecked task…"
                      maxLength={MAX_TASK_TITLE_LENGTH}
                      value={modalTaskTitle}
                      onChange={event => setModalTaskTitle(event.target.value)}
                    />
                  </div>
                  <Button type="submit" pending={isCreatingTask} className="shrink-0 px-3.5">
                    <Plus className="size-4" aria-hidden="true" />
                    Add
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="modal-new-task-repeat"
                    checked={modalTaskRepeatable}
                    onCheckedChange={checked => setModalTaskRepeatable(checked === true)}
                  />
                  <Label htmlFor="modal-new-task-repeat" className="cursor-pointer text-[12.5px] font-medium text-text-secondary">
                    Repeat daily from {modalDate}
                  </Label>
                </div>
              </form>
            )}

            <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
              <Button
                variant="ghost"
                className="h-9 min-h-9 px-3 text-[13px]"
                onClick={() => {
                  setPanel({ kind: 'day', date: modalDate });
                  setModalDate(null);
                }}
              >
                Open side details
              </Button>
              <Button variant="secondary" onClick={() => setModalDate(null)}>
                Done
              </Button>
            </div>
          </>
        )}
      </Dialog>

      {/* Mandatory CRUD Confirmation Dialog */}
      <ConfirmDialog
        open={pendingConfirm !== null}
        onClose={() => setPendingConfirm(null)}
        pending={anyMutating}
        tone={
          pendingConfirm?.kind === 'removeMember'
          || pendingConfirm?.kind === 'deleteTask'
          || (pendingConfirm?.kind === 'archive' && pendingConfirm.archived)
          || (pendingConfirm?.kind === 'dayTaskStatus' && (pendingConfirm.status === 'skipped' || pendingConfirm.status === 'open'))
          || (pendingConfirm?.kind === 'completeAll' && !pendingConfirm.complete)
            ? 'destructive'
            : 'positive'
        }
        title={
          pendingConfirm?.kind === 'rename' ? 'Save tracker name?'
            : pendingConfirm?.kind === 'archive' ? (pendingConfirm.archived ? 'Archive tracker?' : 'Restore tracker?')
              : pendingConfirm?.kind === 'addMember' ? 'Add member?'
                : pendingConfirm?.kind === 'removeMember' ? 'Remove member?'
                  : pendingConfirm?.kind === 'createTask' ? 'Add task?'
                    : pendingConfirm?.kind === 'toggleTaskRepeat'
                      ? (pendingConfirm.task.repeatable ? 'Turn off repeatability?' : 'Make task repeatable?')
                      : pendingConfirm?.kind === 'deleteTask' ? 'Delete task?'
                        : pendingConfirm?.kind === 'dayTaskStatus'
                          ? (pendingConfirm.status === 'done' ? 'Mark task complete?' : pendingConfirm.status === 'skipped' ? 'Remove for this day only?' : 'Uncheck task?')
                          : pendingConfirm?.kind === 'dayVisibility'
                            ? (pendingConfirm.visibility === 'members' ? 'Share this day with members?' : 'Make this day private?')
                            : pendingConfirm?.kind === 'monthVisibility'
                              ? (pendingConfirm.visibility === 'members' ? 'Share this month with members?' : 'Make this month private?')
                              : pendingConfirm?.kind === 'completeAll'
                              ? (pendingConfirm.complete ? 'Complete all tasks?' : 'Reset day?')
                              : ''
        }
        description={
          pendingConfirm?.kind === 'rename' ? (
            <>Rename <strong>{value.name}</strong> to <strong>{pendingConfirm.name}</strong>?</>
          ) : pendingConfirm?.kind === 'archive' ? (
            pendingConfirm.archived
              ? <>Archive <strong>{value.name}</strong>? It will become read-only and move to Archived.</>
              : <>Restore <strong>{value.name}</strong> back to Active trackers?</>
          ) : pendingConfirm?.kind === 'addMember' ? (
            <>Give <strong>{pendingConfirm.email}</strong> access to <strong>{value.name}</strong>?</>
          ) : pendingConfirm?.kind === 'removeMember' ? (
            <>Remove <strong>{pendingConfirm.member.name}</strong> ({pendingConfirm.member.email}) from <strong>{value.name}</strong>?</>
          ) : pendingConfirm?.kind === 'createTask' ? (
            <>Add <strong>{pendingConfirm.title}</strong> ({pendingConfirm.repeatable ? 'repeating daily' : 'one-off'}) starting <strong className="font-mono text-[12.5px]">{pendingConfirm.assignedDate}</strong>?</>
          ) : pendingConfirm?.kind === 'toggleTaskRepeat' ? (
            pendingConfirm.task.repeatable
              ? <>Turn off repeatability for <strong>{pendingConfirm.task.title}</strong>? Past days and already-checked entries remain visible; future unchecked days will no longer show it.</>
              : <>Repeat <strong>{pendingConfirm.task.title}</strong> daily starting <strong className="font-mono text-[12.5px]">{pendingConfirm.effectiveDate}</strong>?</>
          ) : pendingConfirm?.kind === 'deleteTask' ? (
            <>Permanently delete <strong>{pendingConfirm.task.title}</strong> and all its check-in history?</>
          ) : pendingConfirm?.kind === 'dayTaskStatus' ? (
            pendingConfirm.status === 'skipped'
              ? <>Remove <strong>{pendingConfirm.task.title}</strong> for <strong className="font-mono text-[12.5px]">{pendingConfirm.date}</strong> only? Other days stay unchanged.</>
              : pendingConfirm.status === 'done'
                ? <>Mark <strong>{pendingConfirm.task.title}</strong> complete on <strong className="font-mono text-[12.5px]">{pendingConfirm.date}</strong>?</>
                : <>Mark <strong>{pendingConfirm.task.title}</strong> incomplete on <strong className="font-mono text-[12.5px]">{pendingConfirm.date}</strong>?</>
          ) : pendingConfirm?.kind === 'dayVisibility' ? (
            pendingConfirm.visibility === 'members'
              ? <>Share your task progress for <strong className="font-mono text-[12.5px]">{pendingConfirm.date}</strong> with tracker members?</>
              : <>Hide your task progress for <strong className="font-mono text-[12.5px]">{pendingConfirm.date}</strong> from other members?</>
          ) : pendingConfirm?.kind === 'monthVisibility' ? (
            pendingConfirm.visibility === 'members'
              ? <>Show your card for <strong>{formatMonthHeading(pendingConfirm.month)}</strong> to tracker members? Private days stay hidden.</>
              : <>Hide your heatmap and day details for <strong>{formatMonthHeading(pendingConfirm.month)}</strong> from other members?</>
          ) : pendingConfirm?.kind === 'completeAll' ? (
            pendingConfirm.complete
              ? <>Mark every active task complete for <strong className="font-mono text-[12.5px]">{pendingConfirm.date}</strong>?</>
              : <>Reset all completed tasks back to open for <strong className="font-mono text-[12.5px]">{pendingConfirm.date}</strong>?</>
          ) : ''
        }
        confirmLabel={
          pendingConfirm?.kind === 'rename' ? 'Save name'
            : pendingConfirm?.kind === 'archive' ? (pendingConfirm.archived ? 'Archive' : 'Restore')
              : pendingConfirm?.kind === 'addMember' ? 'Add member'
                : pendingConfirm?.kind === 'removeMember' ? 'Remove member'
                  : pendingConfirm?.kind === 'createTask' ? 'Add task'
                    : pendingConfirm?.kind === 'toggleTaskRepeat'
                      ? (pendingConfirm.task.repeatable ? 'Turn off repeat' : 'Make repeatable')
                      : pendingConfirm?.kind === 'deleteTask' ? 'Delete task'
                        : pendingConfirm?.kind === 'dayTaskStatus'
                          ? (pendingConfirm.status === 'done' ? 'Mark complete' : pendingConfirm.status === 'skipped' ? 'Skip day' : 'Uncheck')
                          : pendingConfirm?.kind === 'dayVisibility'
                            ? (pendingConfirm.visibility === 'members' ? 'Share day' : 'Make private')
                            : pendingConfirm?.kind === 'monthVisibility'
                              ? (pendingConfirm.visibility === 'members' ? 'Share month' : 'Make private')
                              : pendingConfirm?.kind === 'completeAll'
                              ? (pendingConfirm.complete ? 'Complete all' : 'Reset day')
                              : 'Confirm'
        }
        onConfirm={() => {
          if (!pendingConfirm) return;
          if (pendingConfirm.kind === 'rename') update.mutate({ name: pendingConfirm.name });
          else if (pendingConfirm.kind === 'archive') update.mutate({ archived: pendingConfirm.archived });
          else if (pendingConfirm.kind === 'addMember') addMember.mutate(pendingConfirm.email);
          else if (pendingConfirm.kind === 'removeMember') removeMember.mutate(pendingConfirm.member.id);
          else if (pendingConfirm.kind === 'createTask') {
            createTask.mutate({ title: pendingConfirm.title, repeatable: pendingConfirm.repeatable, assignedDate: pendingConfirm.assignedDate });
          } else if (pendingConfirm.kind === 'toggleTaskRepeat') {
            editTask.mutate({ taskId: pendingConfirm.task.id, repeatable: !pendingConfirm.task.repeatable, effectiveDate: pendingConfirm.effectiveDate });
          } else if (pendingConfirm.kind === 'deleteTask') {
            deleteTask.mutate(pendingConfirm.task.id);
          } else if (pendingConfirm.kind === 'dayTaskStatus') {
            setDayTask.mutate({ date: pendingConfirm.date, taskId: pendingConfirm.task.id, status: pendingConfirm.status });
          } else if (pendingConfirm.kind === 'dayVisibility') {
            setVisibility.mutate({ date: pendingConfirm.date, visibility: pendingConfirm.visibility });
          } else if (pendingConfirm.kind === 'monthVisibility') {
            setMonthVisibility.mutate({ month: pendingConfirm.month, visibility: pendingConfirm.visibility });
          } else if (pendingConfirm.kind === 'completeAll') {
            completeAll.mutate({ date: pendingConfirm.date, complete: pendingConfirm.complete });
          }
        }}
      />
    </>
  );
}

function VisibilityControl({ label, value, onChange }: {
  label: string;
  value: Heatmap['monthVisibility'];
  onChange: (visibility: Heatmap['monthVisibility']) => void;
}) {
  return (
    <div className="flex w-fit flex-wrap items-center gap-1.5">
      <span className="text-[12px] text-text-muted">{label}</span>
      <div role="group" aria-label={label} className="inline-flex rounded-[8px] border border-border bg-muted/60 p-0.5">
        {([
          { value: 'members', label: 'Shared', icon: Eye },
          { value: 'private', label: 'Private', icon: Lock },
        ] as const).map(option => (
          <Button key={option.value} variant="ghost" aria-pressed={value === option.value}
            className="h-7 min-h-7 gap-1.5 rounded-[6px] px-2.5 py-0 text-[12px] font-medium aria-pressed:bg-surface aria-pressed:text-text aria-pressed:shadow-sm"
            onClick={() => { if (value !== option.value) onChange(option.value); }}>
            <option.icon className="size-3" aria-hidden="true" />
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

function CompactGithubGrid({
  data,
  month,
  selectedDate,
  onSelectDay,
}: {
  data: Heatmap;
  month: string;
  selectedDate: string;
  onSelectDay: (date: string) => void;
}) {
  const cells = data.cells;
  const leadingBlanks = cells.length > 0 ? mondayOffset(cells[0].date) : 0;
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});
  const weekColumns = Math.ceil((leadingBlanks + cells.length) / 7);

  const handleKeys = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const shift: Record<string, number> = {
      ArrowLeft: -7,
      ArrowRight: 7,
      ArrowUp: -1,
      ArrowDown: 1,
      Home: -cells.length,
      End: cells.length,
    };
    if (!Object.hasOwn(shift, event.key)) return;
    event.preventDefault();
    const target = cells[Math.max(0, Math.min(cells.length - 1, index + shift[event.key]))];
    buttons.current[target.date]?.focus();
  };

  const titleForCell = (cell: HeatmapCell) => {
    const dayNum = Number(cell.date.slice(8, 10));
    if (cell.locked) return `${dayNum} · ${cell.date} · Private`;
    const vis = cell.visibility === 'members' ? 'Shared with members' : 'Private';
    const ratio = cell.total > 0 ? ` ${cell.completed}/${cell.total} tasks (${cell.percent}%)` : ' No tasks';
    return `${dayNum} · ${cell.date} ·${ratio} · ${vis}`;
  };

  return (
    <div className="inline-flex items-start gap-2 overflow-x-auto p-1" role="group" aria-label={`Monthly heatmap for ${formatMonthHeading(month)}`}>
      <div className="grid grid-rows-7 gap-[6px] pt-[18px] text-right text-[10px]/[18px] font-medium text-text-muted select-none" aria-hidden="true">
        {WEEKDAY_ROWS.map((label, idx) => (
          <span key={label} className="h-[18px]">
            {idx === 0 || idx === 2 || idx === 4 ? label : ''}
          </span>
        ))}
      </div>
      <div className="grid gap-[4px]">
        <div className="flex h-[14px] items-center justify-between text-[11px]/3 font-medium text-text-muted">
          <span>{formatMonthHeading(month).split(' ')[0]}</span>
          <span className="tabular-nums">{cells.length}d</span>
        </div>
        <div
          className="grid grid-flow-col grid-rows-7 gap-[6px]"
          style={{ gridTemplateColumns: `repeat(${weekColumns}, 18px)` }}
        >
          {Array.from({ length: leadingBlanks }, (_, idx) => (
            <span key={`blank-${idx}`} aria-hidden="true" className="size-[18px]" />
          ))}
          {cells.map((cell, index) => {
            const isToday = cell.date === data.today;
            const isFuture = cell.date > data.today;
            const isSelected = cell.date === selectedDate;
            return (
              <button
                key={cell.date}
                ref={node => { buttons.current[cell.date] = node; }}
                type="button"
                disabled={isFuture && cell.locked}
                aria-label={titleForCell(cell)}
                aria-pressed={isSelected}
                data-level={cell.level}
                title={titleForCell(cell)}
                onKeyDown={event => handleKeys(event, index)}
                onClick={() => onSelectDay(cell.date)}
                className={[
                  'relative grid size-[18px] cursor-pointer place-items-center rounded-[3px] border p-0 transition-transform hover:scale-110 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                  cell.locked ? 'bg-canvas' : HEATMAP_LEVEL_CLASS[cell.level],
                  isToday
                    ? 'border-primary ring-1 ring-primary/40'
                    : isFuture
                      ? 'border-dashed border-black/15'
                      : 'border-[rgba(27,31,36,0.08)]',
                  isSelected && !isToday ? 'ring-2 ring-focus/45' : '',
                ].filter(Boolean).join(' ')}
              >
                {cell.locked ? (
                  <Lock className="size-2.5 text-text-muted" aria-hidden="true" />
                ) : cell.visibility === 'members' ? (
                  <span
                    aria-hidden="true"
                    className="absolute right-[1.5px] bottom-[1.5px] size-[4px] rounded-full"
                    style={{ backgroundColor: cell.level >= 3 ? '#ffffff' : '#18181b' }}
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MonthlyCalendar({
  data,
  month,
  currentMonth,
  selectedDate,
  onChangeMonth,
  onSelectDay,
  onInspectDetails,
}: {
  data: Heatmap;
  month: string;
  currentMonth: string;
  selectedDate: string;
  onChangeMonth: (month: string) => void;
  onSelectDay: (date: string) => void;
  onInspectDetails: (date: string) => void;
}) {
  const cells = data.cells;
  const canGoNext = month < currentMonth;

  return (
    <div className="grid gap-3">
      {/* Month switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5">
          <Button
            variant="secondary"
            aria-label="Previous month"
            className="size-8 min-h-8 rounded-[7px] p-0"
            onClick={() => onChangeMonth(shiftMonth(month, -1))}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Button>
          <span className="min-w-[132px] text-center text-[13.5px] font-semibold text-text">
            {formatMonthHeading(month)}
          </span>
          <Button
            variant="secondary"
            aria-label="Next month"
            disabled={!canGoNext}
            className="size-8 min-h-8 rounded-[7px] p-0"
            onClick={() => onChangeMonth(shiftMonth(month, 1))}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
        <div className="flex items-center gap-2">
          {month !== currentMonth && (
            <Button
              variant="ghost"
              className="h-8 min-h-8 rounded-[7px] px-2.5 text-[12px]"
              onClick={() => onChangeMonth(currentMonth)}
            >
              Today
            </Button>
          )}
          <span className="text-[12px] text-text-muted tabular-nums">
            {data.start} → {data.end}
          </span>
        </div>
      </div>

      {/* Compact GitHub-style contribution grid + inline summary */}
      <div className="flex flex-wrap items-center gap-6 py-1">
        <CompactGithubGrid
          data={data}
          month={month}
          selectedDate={selectedDate}
          onSelectDay={onSelectDay}
        />

        <div className="grid min-w-[180px] flex-1 gap-2 border-l border-border pl-5 text-[12px] text-text-muted max-sm:border-l-0 max-sm:pl-0">
          <div className="flex items-center justify-between gap-3">
            <span>Active days</span>
            <span className="font-semibold text-text tabular-nums">{data.completed} / {cells.length}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>Tasks done</span>
            <span className="font-semibold text-text tabular-nums">{data.completedTasks} / {data.totalTasks}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>Perfect days (100%)</span>
            <span className="font-semibold text-text tabular-nums">{data.perfectDays}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>Longest streak</span>
            <span className="font-semibold text-text tabular-nums">{data.longest} {data.longest === 1 ? 'day' : 'days'}</span>
          </div>
        </div>
      </div>

      {/* GitHub-style footer: Less [0][1][2][3][4] More + inspect button */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-[12px] text-text-muted">
        <div className="inline-flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span>Less</span>
            {([0, 1, 2, 3, 4] as const).map(level => (
              <span
                key={level}
                aria-hidden="true"
                className={`size-[11px] rounded-[2px] border border-[rgba(27,31,36,0.08)] ${HEATMAP_LEVEL_CLASS[level]}`}
              />
            ))}
            <span>More</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="size-[5px] rounded-full bg-primary" />
            Shared
          </span>
          <span className="inline-flex items-center gap-1">
            <Lock className="size-3" aria-hidden="true" />
            Private
          </span>
        </div>
        <Button
          variant="secondary"
          className="h-8 min-h-8 rounded-[7px] px-2.5 py-1 text-[12px]"
          onClick={() => onInspectDetails(selectedDate <= data.end && selectedDate >= data.start ? selectedDate : data.today)}
        >
          <CalendarIcon className="size-3.5" aria-hidden="true" />
          Inspect details
        </Button>
      </div>
    </div>
  );
}
