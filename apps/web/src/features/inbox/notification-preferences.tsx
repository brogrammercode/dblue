import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type InboxPreferences } from '@dblue/api-client';
import { Button, Checkbox, Label, Skeleton, toast } from '@dblue/ui';
import { inboxSummaryKey } from './Inbox';

const INSTALLATION = 'dblue.push-installation';
const FIREBASE_APP = 'dblue-inbox';
const PREFERENCES = '/inbox/preferences';

export async function detachPushInstallation() {
  const id = localStorage.getItem(INSTALLATION);
  if (id) await api('/inbox/devices/' + id, { method: 'DELETE' });
}

async function registerDevice(config: NonNullable<InboxPreferences['pushConfig']>) {
  if (!('serviceWorker' in navigator)) throw new Error('This browser does not support push.');
  const [{ getApps, initializeApp }, { getMessaging, getToken, isSupported }] = await Promise.all([
    import('firebase/app'), import('firebase/messaging'),
  ]);
  if (!await isSupported()) throw new Error('This browser does not support push.');
  const { vapidKey, ...options } = config;
  const app = getApps().find(candidate => candidate.name === FIREBASE_APP) ?? initializeApp(options, FIREBASE_APP);
  await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const registration = await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: registration });
  let id = localStorage.getItem(INSTALLATION);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(INSTALLATION, id);
  }
  await api('/inbox/devices/' + id, { method: 'PUT', body: { token } });
}

const preferencesKey = (accountId: string) => ['notification-preferences', accountId];
function usePreferences(accountId: string) {
  return useQuery({
    queryKey: preferencesKey(accountId),
    queryFn: ({ signal }) => api<InboxPreferences>(PREFERENCES, { signal }),
  });
}

export function PushRefresh({ accountId }: { accountId: string }) {
  const cache = useQueryClient();
  const preferences = usePreferences(accountId);
  const config = preferences.data?.pushConfig;
  const enabled = preferences.data?.push;
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const refresh = (event: MessageEvent) => {
      if (event.data?.type !== 'DBLUE_INBOX_UPDATED') return;
      void cache.invalidateQueries({ queryKey: inboxSummaryKey(accountId) });
      void cache.invalidateQueries({ queryKey: ['inbox-items', accountId] });
    };
    navigator.serviceWorker.addEventListener('message', refresh);
    return () => navigator.serviceWorker.removeEventListener('message', refresh);
  }, [accountId, cache]);
  useEffect(() => {
    if (enabled && config && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      void registerDevice(config).catch(() => undefined);
    }
  }, [config, enabled]);
  return null;
}

export function NotificationPreferences({ accountId }: { accountId: string }) {
  const cache = useQueryClient();
  const preferences = usePreferences(accountId);
  const save = useMutation({
    mutationFn: async (choice: { email: boolean; push: boolean }) => {
      if (choice.push && !preferences.data?.push) {
        if (!preferences.data?.pushConfig || typeof Notification === 'undefined') throw new Error('Push is unavailable.');
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') throw new Error('Push permission was not granted.');
        await api(PREFERENCES, { method: 'PUT', body: choice });
        try {
          await registerDevice(preferences.data.pushConfig);
        } catch (error) {
          await api(PREFERENCES, { method: 'PUT', body: { ...choice, push: false } });
          throw error;
        }
      } else {
        await api(PREFERENCES, { method: 'PUT', body: choice });
      }
    },
    onSettled: () => cache.invalidateQueries({ queryKey: preferencesKey(accountId) }),
    onError: (error: Error) => toast.error(error.message),
  });
  if (preferences.isPending) return <Skeleton rows={1} label="Loading notification preferences" />;
  const value = preferences.data;
  if (!value) return <Button variant="ghost" onClick={() => void preferences.refetch()}>Retry notification preferences</Button>;
  return (
    <details className="max-w-2xl rounded-xl border border-border px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium">Notification preferences</summary>
      <div className="grid gap-3 py-3">
        <Label className="flex items-center gap-2">
          <Checkbox checked={value.email} disabled={save.isPending || (!value.emailAvailable && !value.email)}
            onCheckedChange={checked => save.mutate({ email: checked === true, push: value.push })} />
          Email updates
        </Label>
        <Label className="flex items-center gap-2">
          <Checkbox checked={value.push} disabled={save.isPending || (!value.pushConfig && !value.push)}
            onCheckedChange={checked => save.mutate({ email: value.email, push: checked === true })} />
          Browser push updates
        </Label>
      </div>
    </details>
  );
}
