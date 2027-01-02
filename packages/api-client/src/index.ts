import { API_PREFIX, LOCAL_SESSION_CSRF_COOKIE, SESSION_CSRF_COOKIE } from '@dblue/constants';
import type { components } from './generated';

type Schema = components['schemas'];
export type Account = Schema['Account'];
export type AdminAccount = Schema['AdminAccount'];
export type Bootstrap = Schema['Bootstrap'];
export type Workspace = Schema['Workspace'];
export type TrackerItem = Required<Schema['TrackerItem']>;
export type Tracker = Schema['Tracker'];
export type HeatmapCell = Schema['HeatmapCell'];
export type Heatmap = Schema['Heatmap'];
export type TaskItem = Schema['TaskItem'];
export type DayTask = Schema['DayTask'];
export type DayDetail = Schema['DayDetail'];
export type Member = Schema['Member'];
export type HeatmapMember = Schema['HeatmapMember'];
export type InboxItem = Schema['InboxItem'];
export type InboxSummary = Schema['InboxSummary'];
export type InboxPreferences = Schema['InboxPreferences'];
export type ScheduledJobStatus = Schema['ScheduledJobStatus'];
export type ChatContact = Schema['ChatContact'];
export type ChatDetail = Schema['ChatDetail'];
export type ChatHistory = Schema['ChatHistory'];
export type ChatMessage = Schema['ChatMessage'];
export type Setting = Schema['Setting'];
export type SecretMeta = Schema['SecretMeta'];
export type Audit = Schema['Audit'];
export type Page<T> = { items: T[]; nextCursor: string | null };

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly requestId: string | null,
    public readonly fieldErrors: NonNullable<Schema['Problem']['errors']> = [],
  ) { super(message); }
}

function csrfToken() {
  const cookies = document.cookie.split(';').map(value => value.trim().split('='));
  return cookies.find(([key]) => key === SESSION_CSRF_COOKIE || key === LOCAL_SESSION_CSRF_COOKIE)?.[1];
}

export async function api<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const headers = new Headers({ accept: 'application/json' });
  if (options.body !== undefined) headers.set('content-type', 'application/json');
  if (options.method && options.method !== 'GET') {
    const token = csrfToken();
    if (token) headers.set('x-csrf-token', token);
  }
  const result = await fetch(API_PREFIX + path, {
    method: options.method, headers, signal: options.signal, credentials: 'same-origin',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (!result.ok) {
    const problem = await result.json().catch(() => null) as Partial<Schema['Problem']> | null;
    throw new ApiError(result.status, problem?.detail ?? 'The request could not be completed.', result.headers.get('x-request-id'), problem?.errors);
  }
  if (result.status === 204) return undefined as T;
  return result.json() as Promise<T>;
}
