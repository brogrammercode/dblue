import { useEffect, useRef, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Inbox as InboxIcon, MessageCircle, Plus } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { create } from 'zustand';
import { api, type ChatContact, type InboxItem, type InboxSummary, type Page } from '@dblue/api-client';
import { TRACKER_ID } from '@dblue/constants';
import { Avatar, Button, Dialog, Panel, Skeleton, toast } from '@dblue/ui';
import type { RequestQueue } from '../../app/request-queue';
import { NotificationPreferences } from './notification-preferences';

const LABELS: Record<InboxItem['type'], string> = {
  CHAT: 'Chat',
  CONSISTENCY: 'Consistency Tracker',
  PLATFORM: 'Platform',
};
const TRACKER_PATH = '/apps/' + TRACKER_ID;
const SUMMARY_KEY = 'inbox-summary';
const ITEMS_KEY = 'inbox-items';
export const inboxSummaryKey = (accountId: string) => [SUMMARY_KEY, accountId];
type OpenThread = { accountId: string; id: string; title: string };
export const useOpenThread = create<{
  thread: OpenThread | null; open: (thread: OpenThread | null) => void;
  contacts: { accountId: string; trackerId: string } | null;
  choose: (contacts: { accountId: string; trackerId: string } | null) => void;
}>(set => ({
  thread: null,
  open: thread => set({ thread }),
  contacts: null,
  choose: contacts => set({ contacts }),
}));

type InboxProps = { accountId: string; queue: RequestQueue };

function useOpenInboxItem(accountId: string) {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const openChat = useOpenThread(state => state.open);
  return useMutation({
    mutationFn: async (item: InboxItem) => {
      if (item.type === 'CHAT') {
        openChat({ accountId, id: item.id, title: item.title });
        return;
      }
      if (item.trackerId) await api('/trackers/' + item.trackerId);
      if (item.unread) await api('/inbox/items/' + item.id, { method: 'PATCH', body: { action: 'read' } });
      await Promise.all([
        cache.invalidateQueries({ queryKey: inboxSummaryKey(accountId) }),
        cache.invalidateQueries({ queryKey: [ITEMS_KEY, accountId] }),
      ]);
      navigate(item.trackerId ? TRACKER_PATH + '/' + item.trackerId : TRACKER_PATH);
    },
    onError: (error: Error) => {
      toast.error(error.message);
      void cache.invalidateQueries({ queryKey: inboxSummaryKey(accountId) });
      void cache.invalidateQueries({ queryKey: [ITEMS_KEY, accountId] });
    },
  });
}

function InboxRow({ item, pending, onOpen }: { item: InboxItem; pending: boolean; onOpen: () => void }) {
  return (
    <Button variant="ghost" data-close-navigation pending={pending} onClick={onOpen}
      className="h-auto min-h-9 w-full justify-start gap-2 rounded-md px-2 py-1.5 text-left">
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className={item.unread ? 'truncate text-xs font-semibold' : 'truncate text-xs'}>{item.title}</span>
        <span className="truncate text-[11px] text-text-muted">{item.subtitle}</span>
      </span>
      {item.unread && <span aria-label="Unread" className="shrink-0 text-[11px] tabular-nums">{item.unreadCount}</span>}
    </Button>
  );
}

export function InboxDock({ accountId, queue, trackerId, pollMs }: InboxProps & { trackerId?: string; pollMs: number }) {
  const [expanded, setExpanded] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const choose = useOpenThread(state => state.choose);
  const summary = useQuery({
    queryKey: inboxSummaryKey(accountId),
    queryFn: ({ signal }) => queue.run(() => api<InboxSummary>('/inbox/summary', { signal }), signal),
    refetchInterval: pollMs,
  });
  const openItem = useOpenInboxItem(accountId);
  return (
    <section aria-label="Inbox preview" className="min-w-0 rounded-xl border border-border bg-surface">
      <div className="flex items-center gap-1 px-1">
        <Button variant="ghost" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}
          className="h-9 min-h-9 min-w-0 flex-1 justify-start gap-2 px-2 text-xs">
          <InboxIcon className="size-4 shrink-0" aria-hidden="true" />
          <span className="flex-1 truncate text-left">Inbox</span>
          {!!summary.data?.unread && <span className="tabular-nums">{summary.data.unread}</span>}
          <ChevronDown className={expanded ? 'size-3 rotate-180' : 'size-3'} aria-hidden="true" />
        </Button>
        {trackerId && summary.data?.chatEnabled && (
          <Button variant="ghost" aria-label="New chat" data-close-navigation className="size-8 min-h-8 p-0"
            onClick={() => choose({ accountId, trackerId })}><Plus className="size-4" /></Button>
        )}
      </div>
      {expanded && (
        <div className="max-h-[min(40svh,320px)] overflow-y-auto border-t border-border p-1">
          {summary.isPending && <Skeleton rows={2} label="Loading Inbox" />}
          {summary.isError && <Button variant="ghost" onClick={() => void summary.refetch()}>Retry Inbox</Button>}
          {!summary.isError && summary.data?.types.map(group => (
            <div key={group.type} className="px-1 py-0.5">
              <Button variant="ghost" aria-expanded={!collapsed.includes(group.type)}
                className="h-8 min-h-8 w-full justify-start gap-2 px-1.5 text-xs"
                onClick={() => setCollapsed(values => values.includes(group.type) ? values.filter(value => value !== group.type) : [...values, group.type])}>
                {group.type === 'CHAT' ? <MessageCircle className="size-3.5" aria-hidden="true" /> : <InboxIcon className="size-3.5" aria-hidden="true" />}
                <span className="flex-1 truncate text-left">{LABELS[group.items[0].type]}</span>
                <ChevronDown className="size-3" aria-hidden="true" />
              </Button>
              {!collapsed.includes(group.type) && (
                <div className="ml-3 border-l border-border pl-1">
                  {group.items.map(item => <InboxRow key={item.id} item={item} pending={openItem.isPending && openItem.variables.id === item.id} onOpen={() => openItem.mutate(item)} />)}
                  {group.hasMore && <Link className="block px-2 py-1.5 text-xs underline" to={'/inbox?type=' + group.type}>View more <span className="sr-only">{LABELS[group.items[0].type]}</span></Link>}
                </div>
              )}
            </div>
          ))}
          {summary.data && <Link to="/inbox" className="block px-2 py-1.5 text-xs underline">{summary.data.hasMoreTypes ? 'View more types' : 'Open Inbox'}</Link>}
        </div>
      )}
    </section>
  );
}

export function ContactsOverlay({ accountId, queue }: InboxProps) {
  const contacts = useOpenThread(state => state.contacts);
  const choose = useOpenThread(state => state.choose);
  return contacts?.accountId === accountId ? <Contacts key={contacts.trackerId} trackerId={contacts.trackerId}
    accountId={accountId} queue={queue} close={() => choose(null)} /> : null;
}

function Contacts({ accountId, trackerId, queue, close }: InboxProps & { trackerId: string; close: () => void }) {
  const open = useOpenThread(state => state.open);
  const contacts = useInfiniteQuery({
    queryKey: ['chat-contacts', accountId, trackerId], initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => queue.run(() => api<Page<ChatContact>>(
      '/chat/contacts?' + new URLSearchParams({ trackerId, ...(pageParam ? { after: pageParam } : {}) }), { signal }), signal),
    getNextPageParam: page => page.nextCursor ?? undefined,
  });
  const start = useMutation({
    mutationFn: (person: ChatContact) => api<{ id: string }>('/chat/conversations', { method: 'POST', body: { trackerId, memberId: person.id } }),
    onSuccess: (record, person) => { close(); open({ accountId, id: record.id, title: person.name }); },
    onError: error => toast.error(error.message),
  });
  return (
    <Dialog open onClose={close} title="New chat">
      {contacts.isPending && <Skeleton rows={2} label="Loading tracker members" />}
      {contacts.isError && <Button variant="ghost" onClick={() => void contacts.refetch()}>Retry members</Button>}
      {contacts.data?.pages[0].items.length === 0 && <p className="text-sm text-text-muted">No other active tracker members.</p>}
      <div className="grid max-h-[45svh] gap-1 overflow-auto">
        {contacts.data?.pages.flatMap(page => page.items).map(person => (
          <Button variant="ghost" key={person.id} pending={start.isPending && start.variables.id === person.id}
            onClick={() => start.mutate(person)} className="justify-start gap-2">
            <Avatar src={person.avatarUrl} name={person.name} /> {person.name}
          </Button>
        ))}
        {contacts.hasNextPage && <Button variant="secondary" pending={contacts.isFetchingNextPage} onClick={() => void contacts.fetchNextPage()}>More members</Button>}
      </div>
    </Dialog>
  );
}

export function InboxPage({ accountId, queue }: InboxProps) {
  const [params] = useSearchParams();
  const type = params.get('type');
  const open = useOpenInboxItem(accountId);
  const sentinel = useRef<HTMLDivElement>(null);
  const feed = useInfiniteQuery({
    queryKey: [ITEMS_KEY, accountId, type], initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => queue.run(() => api<Page<InboxItem>>('/inbox/items?' + new URLSearchParams({
      ...(type ? { type } : {}), ...(pageParam ? { cursor: pageParam } : {}),
    }), { signal }), signal),
    getNextPageParam: page => page.nextCursor ?? undefined,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = feed;
  useEffect(() => {
    if (!sentinel.current || !hasNextPage || isFetchingNextPage) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) void fetchNextPage();
    });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);
  return (
    <Panel title="Inbox" refreshing={Boolean(feed.data && feed.isFetching)}>
      <NotificationPreferences accountId={accountId} />
      <nav aria-label="Inbox types" className="flex flex-wrap gap-2">
        <Button variant={type ? 'ghost' : 'secondary'} asChild><Link to="/inbox">All types</Link></Button>
        {Object.entries(LABELS).map(([key, name]) => <Button variant={type === key ? 'secondary' : 'ghost'} key={key} asChild><Link to={'/inbox?type=' + key}>{name}</Link></Button>)}
      </nav>
      {feed.isPending && <Skeleton rows={3} label="Loading Inbox" />}
      {feed.isError && <Button variant="secondary" onClick={() => void feed.refetch()}>Retry Inbox</Button>}
      {feed.data?.pages[0].items.length === 0 && <p className="text-sm text-text-muted">No updates here yet.</p>}
      <div className="grid max-w-2xl gap-1">
        {feed.data?.pages.flatMap(page => page.items).map(item => <InboxRow key={item.id} item={item} pending={open.isPending && open.variables.id === item.id} onOpen={() => open.mutate(item)} />)}
        {hasNextPage && <div ref={sentinel}><Button variant="ghost" pending={isFetchingNextPage} onClick={() => void fetchNextPage()}>Load more</Button></div>}
      </div>
    </Panel>
  );
}
