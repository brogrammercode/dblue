export const API_PREFIX = '/api/v1';
export const TRACKER_ID = 'consistency-tracker';
export const MAX_TRANSPORT_BYTES = 131072;
export const MAX_TRACKER_NAME_LENGTH = 100;
export const SESSION_COOKIE = '__Host-dblue-session';
export const SESSION_CSRF_COOKIE = '__Host-dblue-csrf';
export const LOCAL_SESSION_COOKIE = 'dblue-local-session';
export const LOCAL_SESSION_CSRF_COOKIE = 'dblue-local-csrf';
export const SIGN_IN_CHALLENGE_COOKIE = '__Host-dblue-sign-in';
export const LOCAL_SIGN_IN_CHALLENGE_COOKIE = 'dblue-local-sign-in';
export const SIGN_IN_CHALLENGE_SECONDS = 300;
export const PUBLIC_BOOTSTRAP_RETENTION_MS = 300000;
export const QUERY_KEYS = {
  BOOTSTRAP: 'bootstrap',
  SESSION: 'session',
  WORKSPACE: 'workspace',
  TRACKERS: 'trackers',
  TRACKER: 'tracker',
  HEATMAP: 'heatmap',
  MEMBERS: 'members',
  SETTINGS: 'settings',
  AUDIT: 'audit',
} as const;
export const SETTING_KEYS = {
  GOOGLE_CLIENT_ID: 'GOOGLE_CLIENT_ID',
  APPROVED_ORIGINS: 'APPROVED_ORIGINS',
  TRACKER_ENABLED: 'TRACKER_ENABLED',
  LIST_BATCH_SIZE: 'LIST_BATCH_SIZE',
  MAX_LIST_BATCH_SIZE: 'MAX_LIST_BATCH_SIZE',
  REQUEST_CONCURRENCY: 'REQUEST_CONCURRENCY',
  WORKSPACE_STALE_MS: 'WORKSPACE_STALE_MS',
  TRACKER_STALE_MS: 'TRACKER_STALE_MS',
  QUERY_RETENTION_MS: 'QUERY_RETENTION_MS',
  JSON_PAYLOAD_BYTES: 'JSON_PAYLOAD_BYTES',
  AUTH_RATE_LIMIT: 'AUTH_RATE_LIMIT',
  SESSION_IDLE_MINUTES: 'SESSION_IDLE_MINUTES',
  SESSION_MAX_HOURS: 'SESSION_MAX_HOURS',
} as const;
