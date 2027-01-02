import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Maximize2, Minimize2, X } from 'lucide-react';
import { api, ApiError, type ChatDetail, type ChatHistory, type ChatMessage } from '@dblue/api-client';
import { Avatar, Button, Dialog, Skeleton, Textarea, toast } from '@dblue/ui';
import type { RequestQueue } from '../../app/request-queue';
import { inboxSummaryKey, useOpenThread } from './Inbox';

type Props = { accountId: string; queue: RequestQueue; pollMs: number };

function mergeMessages(left: ChatMessage[], right: ChatMessage[]) {
  return [...new Map([...left, ...right].map(item => [item.id, item])).values()]
    .sort((a, b) => a.sequence - b.sequence);
}

export function ChatOverlay(props: Props) {
  const thread = useOpenThread(state => state.thread);
  if (thread?.accountId !== props.accountId) return null;
  return <ChatPanel key={thread.id} {...props} id={thread.id} title={thread.title} />;
}

function ChatPanel({ accountId, queue, id, title, pollMs }: Props & { id: string; title: string }) {
  const open = useOpenThread(state => state.open);
  const cache = useQueryClient();
  const [expanded, setExpanded] = useState(() => matchMedia('(max-width: 767px)').matches);
  const [draft, setDraft] = useState('');
  const [nearEnd, setNearEnd] = useState(true);
  const failedSend = useRef<{ body: string; clientMessageId: string } | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const oldHeight = useRef<number | null>(null);
  const lastMarked = useRef(0);
  const position = useRef(0);
  const conversation = '/chat/conversations/' + id;
  const queryKey = ['chat-history', accountId, id];
  const close = () => {
    open(null);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-label="Inbox preview"] button')?.focus());
  };
  const detail = useQuery({
    queryKey: ['chat-detail', accountId, id],
    queryFn: ({ signal }) => queue.run(() => api<ChatDetail>(conversation, { signal }), signal, 2),
    retry: false,
  });
  const history = useQuery({
    queryKey, enabled: detail.isSuccess && !detail.error, refetchInterval: pollMs, retry: false,
    queryFn: async ({ signal }) => {
      const previous = cache.getQueryData<ChatHistory>(queryKey);
      const cursor = previous?.nextAfter;
      const data = await queue.run(() => api<ChatHistory>(conversation + '/messages' +
        (cursor ? '?' + new URLSearchParams({ after: cursor }) : ''), { signal }), signal);
      const current = cache.getQueryData<ChatHistory>(queryKey);
      return current && cursor ? { ...data, items: mergeMessages(current.items, data.items), nextBefore: current.nextBefore } : data;
    },
  });
  const older = useMutation({
    mutationFn: (cursor: string) => api<ChatHistory>(conversation + '/messages?' + new URLSearchParams({ before: cursor })),
    onSuccess: data => {
      if (scroll.current) oldHeight.current = scroll.current.scrollHeight;
      cache.setQueryData<ChatHistory>(queryKey, previous => previous && ({
        ...previous, items: mergeMessages(data.items, previous.items), nextBefore: data.nextBefore,
      }));
    },
    onError: error => toast.error(error.message),
  });
  const markRead = useMutation({
    mutationFn: (sequence: number) => api(conversation + '/read', { method: 'PUT', body: { sequence } }),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: inboxSummaryKey(accountId) });
      void cache.invalidateQueries({ queryKey: ['inbox-items', accountId] });
    },
    onError: () => { lastMarked.current = 0; },
  });
  const send = useMutation({
    mutationFn: (message: { clientMessageId: string; body: string }) =>
      api<ChatMessage>(conversation + '/messages', { method: 'POST', body: message }),
    onSuccess: (_, message) => {
      failedSend.current = null;
      setDraft(current => current.trim() === message.body ? '' : current);
      setNearEnd(true);
      void history.refetch();
      void cache.invalidateQueries({ queryKey: inboxSummaryKey(accountId) });
    },
    onError: (error, message) => { failedSend.current = message; toast.error(error.message); },
  });
  const blocked = [detail.error, history.error, send.error, markRead.error].some(error =>
    error instanceof ApiError && [401, 403, 404].includes(error.status));
  const latest = history.data?.items.at(-1)?.sequence;
  useLayoutEffect(() => {
    if (!scroll.current) return;
    if (oldHeight.current !== null) {
      scroll.current.scrollTop += scroll.current.scrollHeight - oldHeight.current;
      oldHeight.current = null;
    } else {
      scroll.current.scrollTop = nearEnd ? scroll.current.scrollHeight : position.current;
    }
  }, [expanded, history.data, nearEnd]);

  const mark = markRead.mutate;
  useEffect(() => {
    if (blocked || !nearEnd || !latest || latest <= lastMarked.current || document.visibilityState !== 'visible') return;
    lastMarked.current = latest;
    mark(latest);
  }, [blocked, latest, mark, nearEnd]);

  useEffect(() => {
    if (!blocked) return;
    setDraft('');
    failedSend.current = null;
    cache.removeQueries({ queryKey: ['chat-history', accountId, id] });
    void cache.invalidateQueries({ queryKey: inboxSummaryKey(accountId) });
  }, [accountId, blocked, cache, id]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || send.isPending) return;
    const previous = failedSend.current;
    send.mutate(previous?.body === body ? previous : { body, clientMessageId: crypto.randomUUID() });
  }

  const name = detail.data?.peer.name ?? title;
  const content = blocked ? <p className="p-4 text-sm">This conversation is unavailable.</p> : (
    <>
      <div ref={scroll} onScroll={event => {
        const target = event.currentTarget;
        position.current = target.scrollTop;
        setNearEnd(target.scrollHeight - target.clientHeight - target.scrollTop < 40);
      }} aria-label="Chat messages"
        className="grid min-h-36 max-h-[min(48svh,540px)] content-start gap-2 overflow-y-auto bg-shell-bg p-3">
        {(history.isPending || detail.isPending) && !detail.error && <Skeleton rows={3} label="Loading messages" />}
        {detail.isError && <Button variant="secondary" onClick={() => void detail.refetch()}>Retry conversation</Button>}
        {history.isError && <Button variant="secondary" onClick={() => void history.refetch()}>Retry messages</Button>}
        {history.data?.nextBefore && (
          <Button variant="ghost" pending={older.isPending} onClick={() => older.mutate(history.data!.nextBefore!)}>Older messages</Button>
        )}
        {history.data?.items.length === 0 && <p className="px-2 py-4 text-sm text-text-muted">Start the conversation.</p>}
        {history.data?.items.map(message => {
          const own = message.senderId === accountId;
          const sender = own ? 'You' : name;
          return <article key={message.id} className="flex min-w-0 items-start gap-3 rounded-xl bg-surface p-3">
            <Avatar name={sender} src={own ? null : detail.data?.peer.avatarUrl} />
            <div className="grid min-w-0 gap-1">
              <h3 className="text-sm font-semibold">{sender}</h3>
              <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
            </div>
          </article>;
        })}
      </div>
      {!nearEnd && <Button variant="ghost" onClick={() => setNearEnd(true)} className="justify-self-center">Jump to latest</Button>}
      {detail.data && !detail.data.peer.archived && (
        <form onSubmit={submit} className="flex items-end gap-2 border-t border-border bg-surface p-3">
          <Textarea aria-label="Write a message" value={draft} onChange={event => setDraft(event.target.value)} rows={2}
            className="min-w-0 flex-1 resize-none" />
          <Button type="submit" disabled={!draft.trim()} pending={send.isPending}>Send</Button>
        </form>
      )}
    </>
  );
  if (expanded) {
    return <Dialog open onClose={close} title={name} className="max-w-[680px] max-md:h-svh max-md:max-h-svh max-md:w-full max-md:rounded-none">
      <Button variant="ghost" onClick={() => setExpanded(false)} className="justify-self-end"><Minimize2 className="size-4" /> Restore chat</Button>
      {content}
    </Dialog>;
  }
  return (
    <section role="region" aria-label={'Chat with ' + name}
      className="fixed bottom-3 right-3 z-40 grid max-h-[85svh] w-[calc(100%-1.5rem)] max-w-[400px] overflow-hidden rounded-2xl border border-border bg-surface shadow-xl sm:bottom-5 sm:right-5">
      <header className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <h2 className="truncate text-[15px] font-semibold">{name}</h2>
        <div className="flex gap-1">
          <Button variant="ghost" aria-label="Expand chat" className="size-8 min-h-8 p-0" onClick={() => setExpanded(true)}><Maximize2 className="size-4" /></Button>
          <Button variant="ghost" aria-label="Close chat" className="size-8 min-h-8 p-0" onClick={close}><X className="size-4" /></Button>
        </div>
      </header>
      {content}
    </section>
  );
}
