import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, Route, Routes, useNavigate, useParams } from 'react-router';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { api, ApiError, type Account, type Heatmap, type Member, type Page, type Tracker, type TrackerItem, type Workspace } from '@dblue/api-client';
import { MAX_TRACKER_NAME_LENGTH, QUERY_KEYS, TRACKER_ID } from '@dblue/constants';
import { Alert, Button, Panel, Skeleton } from '@dblue/ui';
import { RequestQueue } from '../../app/request-queue';
import { useWorkspace } from '../../app/workspace-store';

const TOOL_PATH = '/apps/' + TRACKER_ID;
const LIST_FIELDS = 'id,name,status,date,owner';
const accessLost = (error: Error | null) => error instanceof ApiError && [401, 403, 404].includes(error.status);
type Context = { account: Account; policy: Workspace; queue: RequestQueue };

export default function Consistency(context: Context) {
  const open = useWorkspace(state => state.open);
  useEffect(() => { open({ id: TRACKER_ID, name: 'Consistency Tracker' }); }, [open]);
  return <div className="grid gap-4">
    <div><h1>Consistency Tracker</h1><p className="text-text-muted">Share a tracker and keep a separate record of your progress.</p></div>
    <div className="grid items-start gap-6 md:grid-cols-[minmax(250px,0.85fr)_minmax(0,2fr)]">
      <TrackerList {...context} />
      <Routes>
        <Route index element={<Panel title="Choose a tracker"><p className="text-text-muted">Open a tracker to see your heatmap and check in.</p></Panel>} />
        <Route path=":trackerId" element={<TrackerDetail {...context} />} />
      </Routes>
    </div>
  </div>;
}

function TrackerList({ account, policy, queue }: Context) {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [archived, setArchived] = useState(false);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const key = [QUERY_KEYS.TRACKERS, account.id, archived, LIST_FIELDS, policy.batchSize];
  const list = useInfiniteQuery<Page<TrackerItem>, Error, InfiniteData<Page<TrackerItem>>, typeof key, string | null>({
    queryKey: key, initialPageParam: null as string | null, getNextPageParam: page => page.nextCursor ?? undefined,
    staleTime: policy.trackerStaleMs, gcTime: policy.retentionMs,
    queryFn: ({ pageParam, signal }) => {
      const query = new URLSearchParams({ fields: LIST_FIELDS, archived: String(archived), limit: String(policy.batchSize) });
      if (pageParam) query.set('cursor', pageParam);
      return queue.run(() => api<Page<TrackerItem>>('/trackers?' + query, { signal }), signal, 1);
    },
  });
  const { fetchNextPage, hasNextPage, isFetching, isFetchNextPageError } = list;
  useEffect(() => {
    if (!sentinel.current || !hasNextPage || isFetching || isFetchNextPageError || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) void fetchNextPage({ cancelRefetch: false }); }, { rootMargin: '100px' });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetching, isFetchNextPageError]);
  const create = useMutation({
    mutationFn: () => api<Tracker>('/trackers', { method: 'POST', body: { name, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone } }),
    onSuccess: async tracker => {
      setName('');
      setCreating(false);
      setArchived(false);
      await cache.invalidateQueries({ queryKey: [QUERY_KEYS.TRACKERS, account.id] });
      navigate(TOOL_PATH + '/' + tracker.id);
    },
  });
  const items = list.data?.pages.flatMap(page => page.items) ?? [];
  return <Panel title={archived ? 'Archived trackers' : 'Trackers'} refreshing={Boolean(list.data && list.isFetching && !list.isFetchingNextPage)}>
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" onClick={() => setArchived(value => !value)}>{archived ? 'Show active' : 'Show archived'}</Button>
      {!archived && <Button onClick={() => setCreating(value => !value)}>{creating ? 'Cancel' : 'New tracker'}</Button>}
    </div>
    {creating && <form className="grid gap-4" onSubmit={event => { event.preventDefault(); create.mutate(); }}>
      <label>Tracker name <input required maxLength={MAX_TRACKER_NAME_LENGTH} value={name} onChange={event => setName(event.target.value)} /></label>
      <Button type="submit" pending={create.isPending}>Create tracker</Button>
    </form>}
    {create.error && <Alert>{create.error.message}</Alert>}
    {list.isPending && <Skeleton label="Loading trackers" />}
    {list.error && <Alert>{list.error.message} <Button variant="secondary" onClick={() => { if (isFetchNextPageError) void fetchNextPage(); else void list.refetch(); }}>Retry</Button></Alert>}
    {!accessLost(list.error) && <>
      {list.isSuccess && !items.length && <p className="text-text-muted">No {archived ? 'archived' : 'active'} trackers yet.</p>}
      <ul className="m-0 grid list-none gap-1 p-0">{items.map(item => <li key={item.id}><Link className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 py-1.5 aria-current:bg-selected" to={TOOL_PATH + '/' + item.id}>
        <span>{item.name}</span><small className="text-text-muted">{item.owner ? 'Owner' : 'Member'}</small>
      </Link></li>)}</ul>
      {list.isFetchingNextPage && <Skeleton rows={2} label="Loading more trackers" />}
      {hasNextPage && <><div ref={sentinel} aria-hidden="true" /><Button variant="ghost" disabled={isFetching} onClick={() => void fetchNextPage({ cancelRefetch: false })}>Load more</Button></>}
    </>}
  </Panel>;
}

function TrackerDetail({ account, policy, queue }: Context) {
  const { trackerId: id } = useParams();
  const cache = useQueryClient();
  const trackerKey = [QUERY_KEYS.TRACKER, account.id, id];
  const heatmapKey = [QUERY_KEYS.HEATMAP, account.id, id];
  const tracker = useQuery({
    queryKey: trackerKey, enabled: Boolean(id), staleTime: policy.trackerStaleMs, gcTime: policy.retentionMs,
    queryFn: ({ signal }) => queue.run(() => api<Tracker>('/trackers/' + id, { signal }), signal, 2),
  });
  const heatmap = useQuery({
    queryKey: heatmapKey, enabled: Boolean(id), staleTime: policy.trackerStaleMs, gcTime: policy.retentionMs,
    queryFn: ({ signal }) => queue.run(() => api<Heatmap>('/trackers/' + id + '/heatmap', { signal }), signal, 1),
  });
  const update = useMutation({
    mutationFn: (body: { name?: string; archived?: boolean }) => api<Tracker>('/trackers/' + id, { method: 'PATCH', body }),
    onSuccess: async value => {
      cache.setQueryData(trackerKey, value);
      await cache.invalidateQueries({ queryKey: [QUERY_KEYS.TRACKERS, account.id] });
    },
  });
  const check = useMutation({
    mutationFn: (input: { date: string; complete: boolean }) => api('/trackers/' + id + '/check-ins/' + input.date, { method: 'PUT', body: { complete: input.complete } }),
    onSuccess: async () => { await cache.invalidateQueries({ queryKey: heatmapKey }); },
  });
  if (accessLost(tracker.error) || accessLost(heatmap.error) || accessLost(check.error)) return <Panel title="Tracker unavailable"><Link to={TOOL_PATH}>Return to trackers</Link></Panel>;
  if (tracker.isPending) return <Panel title="Tracker"><Skeleton /></Panel>;
  if (!tracker.data) return <Alert>{tracker.error?.message ?? 'Tracker unavailable.'} <Button variant="secondary" onClick={() => void tracker.refetch()}>Retry</Button></Alert>;
  const value = tracker.data;
  return <div className="grid gap-4">
    <Panel title={value.name} refreshing={tracker.isFetching}>
      <p className="text-text-muted">{value.archived ? 'Archived · ' : ''}{value.timeZone}</p>
      {value.owner && <form className="flex flex-wrap items-center gap-2" key={value.name} onSubmit={event => {
        event.preventDefault();
        update.mutate({ name: String(new FormData(event.currentTarget).get('name')) });
      }}>
        <label>Tracker name <input required name="name" defaultValue={value.name} maxLength={MAX_TRACKER_NAME_LENGTH} /></label>
        <Button type="submit" pending={update.isPending && update.variables?.name !== undefined} disabled={update.isPending}>Rename</Button>
        <Button variant="secondary" pending={update.isPending && update.variables?.archived !== undefined} disabled={update.isPending} onClick={() => update.mutate({ archived: !value.archived })}>{value.archived ? 'Restore' : 'Archive'}</Button>
      </form>}
      {update.error && <Alert>{update.error.message}</Alert>}
    </Panel>
    <Panel title="Your heatmap" refreshing={Boolean(heatmap.data && heatmap.isFetching)}>
      {heatmap.isPending && <div className="grid gap-4" role="status" aria-label="Loading heatmap">
        <div className="h-[50px] w-full max-w-[320px] rounded-lg bg-skeleton" aria-hidden="true" />
        <div className="h-[122px] bg-[radial-gradient(circle,var(--color-skeleton)_6px,transparent_7px)] bg-size-[18px_18px]" aria-hidden="true" />
        <div className="h-9 w-full max-w-[220px] rounded-lg bg-skeleton" aria-hidden="true" />
      </div>}
      {heatmap.error && <Alert>{heatmap.error.message} <Button variant="secondary" onClick={() => void heatmap.refetch()}>Retry</Button></Alert>}
      {heatmap.data && <Calendar key={value.id} data={heatmap.data} archived={value.archived} pending={check.isPending} onChange={(date, complete) => check.mutate({ date, complete })} />}
      {check.error && <Alert>{check.error.message}</Alert>}
    </Panel>
    {value.owner && <Roster {...{ id: value.id, account, archived: value.archived, policy, queue }} />}
  </div>;
}

function Roster({ id, account, archived, policy, queue }: Context & { id: string; archived: boolean }) {
  const cache = useQueryClient();
  const [email, setEmail] = useState('');
  const key = [QUERY_KEYS.MEMBERS, account.id, id];
  const roster = useQuery({
    queryKey: key, staleTime: policy.trackerStaleMs, gcTime: policy.retentionMs,
    queryFn: ({ signal }) => queue.run(() => api<Member[]>('/trackers/' + id + '/members', { signal }), signal),
  });
  const add = useMutation({
    mutationFn: () => api('/trackers/' + id + '/members', { method: 'POST', body: { email } }),
    onSuccess: async () => { setEmail(''); await cache.invalidateQueries({ queryKey: key }); },
  });
  const remove = useMutation({
    mutationFn: (member: string) => api('/trackers/' + id + '/members/' + member, { method: 'DELETE' }),
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
  });
  const submit = (event: FormEvent) => { event.preventDefault(); add.mutate(); };
  return <Panel title="Members" refreshing={Boolean(roster.data && roster.isFetching)}>
    {roster.isPending && <Skeleton rows={2} />}
    {roster.error && <Alert>{roster.error.message} <Button variant="secondary" onClick={() => void roster.refetch()}>Retry</Button></Alert>}
    {!accessLost(roster.error) && <ul className="m-0 grid list-none gap-1 p-0">{roster.data?.map(member => <li key={member.id} className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 py-1.5 aria-current:bg-selected">
      <span>{member.name} <small className="text-text-muted">{member.email}</small></span>
      {member.id !== account.id && !archived && <Button variant="secondary" pending={remove.isPending && remove.variables === member.id} disabled={remove.isPending} onClick={() => remove.mutate(member.id)}>Remove</Button>}
    </li>)}</ul>}
    {!archived && <form className="grid gap-4" onSubmit={submit}>
      <label>Admitted account email <input value={email} onChange={event => setEmail(event.target.value)} type="email" required /></label>
      <Button type="submit" pending={add.isPending}>Add member</Button>
    </form>}
    {(add.error || remove.error) && <Alert>{(add.error ?? remove.error)?.message}</Alert>}
  </Panel>;
}

function dates(data: Heatmap) {
  const first = Date.parse(data.start + 'T00:00:00Z');
  const last = Date.parse(data.today + 'T00:00:00Z');
  const result: string[] = [];
  for (let at = first; at <= last; at += 86400000) result.push(new Date(at).toISOString().slice(0, 10));
  return result;
}

function Calendar({ data, archived, pending, onChange }: { data: Heatmap; archived: boolean; pending: boolean; onChange: (date: string, complete: boolean) => void }) {
  const [selection, setSelection] = useState(data.today);
  const days = dates(data);
  const selected = days.includes(selection) ? selection : data.today;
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
    setSelection(date);
    buttons.current[date]?.focus();
  };
  return <>
    <dl className="m-0 flex flex-wrap gap-5 [&_dd]:m-0 [&_dd]:text-xl [&_dd]:font-[650] [&_dd]:tabular-nums"><div><dt>Current streak</dt><dd>{data.current}</dd></div><div><dt>Longest in 12 months</dt><dd>{data.longest}</dd></div><div><dt>Completed days</dt><dd>{data.completed}</dd></div></dl>
    <div ref={scroll} className="overflow-auto p-1.5" aria-label="Last 12 months">
      <div className="grid w-max auto-cols-[14px] grid-flow-col grid-rows-[repeat(7,14px)] gap-1" role="group" aria-label="Daily check-ins. Use arrow keys to move between dates.">
        {days.map((date, index) => <button key={date} type="button" className="size-3.5 cursor-pointer appearance-none rounded-sm border border-border bg-muted p-0 data-[complete=true]:border-primary data-[complete=true]:bg-primary aria-pressed:outline-2 aria-pressed:outline-offset-1 aria-pressed:outline-focus" data-complete={completed.has(date)}
          tabIndex={selected === date ? 0 : -1} aria-pressed={selected === date} title={date}
          aria-label={date + (completed.has(date) ? ', complete' : ', incomplete')}
          ref={node => { buttons.current[date] = node; }}
          onKeyDown={event => handleKeys(event, index)} onClick={() => setSelection(date)} />)}
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-2"><label>Selected date <input type="date" value={selected} min={data.start} max={data.today} onChange={event => { if (days.includes(event.target.value)) setSelection(event.target.value); }} /></label><span>{completed.has(selected) ? 'Complete' : 'Incomplete'}</span>
      {!archived && <Button pending={pending} onClick={() => onChange(selected, !completed.has(selected))}>{completed.has(selected) ? 'Undo check-in' : 'Check in'}</Button>}
    </div>
  </>;
}
