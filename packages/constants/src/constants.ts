export const API_PREFIX = '/api/v1';
export const TRACKER_ID = 'consistency-tracker';
export const MAX_TRANSPORT_BYTES = 131072;
export const MAX_TRACKER_NAME_LENGTH = 100;
export const MAX_TASK_TITLE_LENGTH = 120;
export const SESSION_COOKIE = '__Host-dblue-session';
export const SESSION_CSRF_COOKIE = '__Host-dblue-csrf';
export const LOCAL_SESSION_COOKIE = 'dblue-local-session';
export const LOCAL_SESSION_CSRF_COOKIE = 'dblue-local-csrf';
export const SIGN_IN_CHALLENGE_COOKIE = '__Host-dblue-sign-in';
export const LOCAL_SIGN_IN_CHALLENGE_COOKIE = 'dblue-local-sign-in';
export const SIGN_IN_CHALLENGE_SECONDS = 300;
export const OAUTH_CALLBACK_PATH = '/api/v1/auth/google/callback';
export const AUTH_ERROR_MESSAGES = {
  cancelled: 'Google sign-in was cancelled. Try again when you are ready.',
  expired: 'Start Google sign-in again.',
  session_expired: 'Start Google sign-in again.',
  invalid_state: 'Start Google sign-in again.',
  missing_code: 'Start Google sign-in again.',
  not_admitted: 'This account has not been admitted.',
  setup_complete: 'Setup has already been completed.',
  setup_denied: 'Setup authorization was rejected.',
  origin_denied: 'This browser origin is not approved.',
  verification_failed: 'Google could not verify this sign-in.',
  unavailable: 'Google sign-in could not be completed right now.',
} as const;
export type AuthErrorCode = keyof typeof AUTH_ERROR_MESSAGES;
export const PUBLIC_BOOTSTRAP_RETENTION_MS = 300000;
export const QUERY_KEYS = {
  BOOTSTRAP: 'bootstrap',
  SESSION: 'session',
  WORKSPACE: 'workspace',
  TRACKERS: 'trackers',
  TRACKER: 'tracker',
  HEATMAP: 'heatmap',
  TASKS: 'tasks',
  DAY_DETAIL: 'day-detail',
  MEMBERS: 'members',
  SETTINGS: 'settings',
  SECRETS: 'secrets',
  ACCOUNTS: 'accounts',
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
export const SECRET_KEYS = {
  GOOGLE_CLIENT_SECRET: 'GOOGLE_CLIENT_SECRET',
  INITIAL_ADMIN_SETUP_TOKEN: 'INITIAL_ADMIN_SETUP_TOKEN',
} as const;
