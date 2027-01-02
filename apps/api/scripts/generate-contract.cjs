require('reflect-metadata');
const { writeFileSync } = require('node:fs');
const { SwaggerModule, DocumentBuilder } = require('@nestjs/swagger');
const { createApp } = require('../dist/bootstrap.js');

const text = { type: 'string' };
const integer = { type: 'integer' };
const boolean = { type: 'boolean' };
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const arr = (items) => ({ type: 'array', items });
const ref = (name) => ({ $ref: '#/components/schemas/' + name });
const nullable = (schema) => ({ ...schema, nullable: true });
const page = (item) => obj({ items: arr(item), nextCursor: nullable(text) });
const trackerFields = { id: text, name: text, date: text, owner: boolean };
const visibility = { type: 'string', enum: ['private', 'members'] };
const schemas = {
  InboxItem: obj({ id: text, type: { type: 'string', enum: ['CHAT','CONSISTENCY','PLATFORM'] }, title: text, subtitle: text, time: text, unread: boolean, unreadCount: integer, trackerId: nullable(text), avatarUrl: nullable(text) }),
  InboxSummary: obj({ unread: integer, hasMoreTypes: boolean, chatEnabled: boolean, types: arr(obj({ type: text, count: integer, unread: integer, items: arr(ref('InboxItem')), hasMore: boolean })) }),
  InboxPreferences: obj({ email: boolean, push: boolean, emailAvailable: boolean, pushConfig: nullable(obj({ projectId: text, apiKey: text, appId: text, messagingSenderId: text, vapidKey: text })) }),
  ScheduledJobStatus: obj({ enabled: boolean, requestedTime: text, timeZone: text, lastRun: nullable(obj({ date: text, status: text, startedAt: text, completedAt: nullable(text) })), deliveries: arr(obj({ channel: text, status: text, count: integer })) }),
  ChatContact: obj({ id: text, name: text, avatarUrl: nullable(text) }),
  ChatDetail: obj({ id: text, trackerId: text, firstMember: text, secondMember: text, peer: obj({ id: text, name: text, avatarUrl: nullable(text), archived: boolean }) }),
  ChatConversation: obj({ id: text, trackerId: text, firstMember: text, secondMember: text }),
  ChatMessage: obj({ id: text, sequence: integer, senderId: text, clientMessageId: text, body: text, createdAt: text }),
  ChatHistory: obj({ items: arr(ref('ChatMessage')), nextBefore: nullable(text), nextAfter: nullable(text), hasMoreAfter: boolean }),
  Account: obj({ id: text, email: text, name: text, admin: boolean, avatarUrl: nullable(text) }),
  AdminAccount: obj({ id: text, email: text, name: text, admin: boolean, enabled: boolean, linked: boolean, avatarUrl: nullable(text) }),
  Bootstrap: obj({ googleClientId: nullable(text), setupAvailable: boolean }),
  Workspace: obj({ enabledTools: arr(text), chatPollMs: integer, inboxPollMs: integer, batchSize: integer, concurrency: integer, workspaceStaleMs: integer, trackerStaleMs: integer, retentionMs: integer }),
  TrackerItem: obj({ ...trackerFields, status: { type: 'string', enum: ['active', 'archived'] } }, []),
  Tracker: obj({ ...trackerFields, timeZone: text, archived: boolean }),
  HeatmapCell: obj({
    date: text,
    total: integer,
    completed: integer,
    percent: integer,
    level: { type: 'integer', enum: [0, 1, 2, 3, 4] },
    visibility,
    locked: boolean,
  }),
  Heatmap: obj({
    today: text,
    month: text,
    start: text,
    end: text,
    timeZone: text,
    memberId: text,
    monthVisibility: visibility,
    days: arr(text),
    cells: arr(ref('HeatmapCell')),
    completed: integer,
    current: integer,
    longest: integer,
    perfectDays: integer,
    totalTasks: integer,
    completedTasks: integer,
    rate: integer,
  }),
  TaskItem: obj({
    id: text,
    title: text,
    repeatable: boolean,
    wasRepeatable: boolean,
    assignedDate: text,
    repeatStartedOn: nullable(text),
    repeatEndedOn: nullable(text),
    completedDate: nullable(text),
    doneToday: boolean,
  }),
  DayTask: obj({
    id: text,
    title: text,
    repeatable: boolean,
    wasRepeatable: boolean,
    assignedDate: text,
    repeatStartedOn: nullable(text),
    repeatEndedOn: nullable(text),
    completedDate: nullable(text),
    status: { type: 'string', enum: ['done', 'open'] },
    done: boolean,
  }),
  DayDetail: obj({
    date: text,
    visibility,
    locked: boolean,
    total: integer,
    completed: integer,
    percent: integer,
    level: { type: 'integer', enum: [0, 1, 2, 3, 4] },
    tasks: arr(ref('DayTask')),
  }),
  Member: obj({ id: text, name: text, email: text, avatarUrl: nullable(text) }),
  HeatmapMember: obj({ id: text, name: text, avatarUrl: nullable(text) }),
  Setting: obj({ key: text, category: text, label: text, value: {}, revision: integer }),
  SecretMeta: obj({ key: text, category: text, label: text, configured: boolean, revision: integer, writeOnly: boolean }),
  Audit: obj({ id: text, at: text, actor: text, action: text, target: text, details: obj({ previous: {}, value: {}, configured: boolean, revision: integer }, []) }),
  Problem: obj({ type: text, title: text, status: integer, detail: text, requestId: text, errors: arr(obj({ field: text, message: text })) }, ['type','title','status','detail']),
};
const json = (schema) => ({ 'application/json': { schema } });
const definitions = [
  ['get','/health',200,obj({ status: text, service: text, version: integer }),null,true],
  ['get','/bootstrap',200,ref('Bootstrap'),null,true],
  ['post','/setup/start',200,obj({ authorizationUrl: text }),obj({ setupToken: text, clientId: text, clientSecret: text, origins: arr(text) }),true],
  ['post','/auth/google/start',200,obj({ authorizationUrl: text }),obj({}),true],
  ['get','/auth/google/callback',303,null,null,true],
  ['get','/me',200,ref('Account')],
  ['patch','/me',200,ref('Account'),obj({ name: text, avatarUrl: nullable(text) },[])],
  ['post','/auth/logout',204],
  ['get','/me/workspace',200,ref('Workspace')],
  ['get','/admin/settings',200,arr(ref('Setting'))],
  ['patch','/admin/settings/{key}',200,obj({ key: text, value: {}, revision: integer }),obj({ value: {}, revision: integer })],
  ['get','/admin/secrets',200,arr(ref('SecretMeta'))],
  ['put','/admin/secrets/{key}',200,obj({ key: text, configured: boolean, revision: integer }),obj({ value: text, revision: integer })],
  ['get','/admin/accounts',200,arr(ref('AdminAccount'))],
  ['post','/admin/accounts',201,obj({ admitted: boolean }),obj({ email: text })],
  ['get','/admin/audit',200,page(ref('Audit'))],
  ['get','/trackers',200,page(ref('TrackerItem'))],
  ['post','/trackers',201,ref('Tracker'),obj({ name: text, timeZone: text })],
  ['get','/trackers/{id}',200,ref('Tracker')],
  ['patch','/trackers/{id}',200,ref('Tracker'),obj({ name: text, archived: boolean },[])],
  ['get','/trackers/{id}/heatmap',200,ref('Heatmap')],
  ['get','/trackers/{id}/heatmap/members',200,arr(ref('HeatmapMember'))],
  ['put','/trackers/{id}/months/{month}/visibility',200,obj({ month: text, visibility }),obj({ visibility })],
  ['get','/trackers/{id}/tasks',200,arr(ref('TaskItem'))],
  ['post','/trackers/{id}/tasks',201,ref('TaskItem'),obj({ title: text, repeatable: boolean, assignedDate: text }, ['title'])],
  ['patch','/trackers/{id}/tasks/{taskId}',200,ref('TaskItem'),obj({ title: text, repeatable: boolean, effectiveDate: text }, [])],
  ['delete','/trackers/{id}/tasks/{taskId}',204],
  ['get','/trackers/{id}/days/{date}',200,ref('DayDetail')],
  ['put','/trackers/{id}/days/{date}/tasks/{taskId}',200,obj({ date: text, taskId: text, status: { type: 'string', enum: ['done', 'open', 'skipped'] } }),obj({ status: { type: 'string', enum: ['done', 'open', 'skipped'] } })],
  ['put','/trackers/{id}/days/{date}/visibility',200,obj({ date: text, visibility }),obj({ visibility })],
  ['put','/trackers/{id}/days/{date}/complete-all',200,obj({ date: text, complete: boolean, updated: integer }),obj({ complete: boolean })],
  ['put','/trackers/{id}/check-ins/{date}',200,obj({ date: text, complete: boolean }),obj({ complete: boolean })],
  ['get','/trackers/{id}/members',200,arr(ref('Member'))],
  ['post','/trackers/{id}/members',204,null,obj({ email: text })],
  ['delete','/trackers/{id}/members/{member}',204],
  ['post','/chat/conversations',201,ref('ChatConversation'),obj({ trackerId: text, memberId: text })],
  ['get','/chat/contacts',200,page(ref('ChatContact'))],
  ['get','/chat/conversations/{id}',200,ref('ChatDetail')],
  ['get','/chat/conversations/{id}/messages',200,ref('ChatHistory')],
  ['post','/chat/conversations/{id}/messages',201,ref('ChatMessage'),obj({ clientMessageId: text, body: text })],
  ['put','/chat/conversations/{id}/read',200,obj({ sequence: integer }),obj({ sequence: integer })],
  ['get','/inbox/summary',200,ref('InboxSummary')],
  ['get','/inbox/items',200,page(ref('InboxItem'))],
  ['patch','/inbox/items/{id}',200,obj({ updated: boolean }),obj({ action: { type: 'string', enum: ['read','dismiss'] } })],
  ['get','/inbox/preferences',200,ref('InboxPreferences')],
  ['put','/inbox/preferences',200,obj({ email: boolean, push: boolean }),obj({ email: boolean, push: boolean })],
  ['put','/inbox/devices/{id}',200,obj({ updated: boolean }),obj({ token: text })],
  ['delete','/inbox/devices/{id}',204],
  ['post','/internal/scheduled-jobs/trigger',200,obj({ status: text, runDate: text },['status']),obj({ scheduledAt: text })],
  ['get','/admin/scheduled-jobs/status',200,ref('ScheduledJobStatus')],
];

async function run() {
  const app = await createApp();
  try {
    const document = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('Dblue API').setVersion('1').addCookieAuth('__Host-dblue-session').build());
    document.components.schemas = { ...document.components.schemas, ...schemas };
    const operations = Object.values(document.paths).reduce((total,path) => total + Object.keys(path).length, 0);
    if (operations !== definitions.length) throw new Error(`Update contract definitions for the changed API endpoints (${operations} vs ${definitions.length}).`);
    for (const [method,path,status,response,body,publicRoute] of definitions) {
      const operation = document.paths['/api/v1' + path]?.[method];
      if (!operation) throw new Error('Missing operation: ' + method + ' ' + path);
      operation.security = publicRoute ? [] : [{ cookie: [] }];
      if (path === '/internal/scheduled-jobs/trigger') {
        document.components.securitySchemes.scheduler = { type: 'http', scheme: 'bearer' };
        operation.security = [{ scheduler: [] }];
      }
      operation.parameters = [...path.matchAll(/\{(\w+)\}/g)].map(([,name]) => ({ name, in: 'path', required: true, schema: text }));
      if (method === 'get' && path === '/trackers') {
        operation.parameters.push(...['fields','archived','cursor','limit'].map(name => ({ name, in: 'query', schema: name === 'limit' ? integer : text })));
      }
      if (method === 'get' && path === '/trackers/{id}/heatmap') {
        operation.parameters.push(...['month','memberId'].map(name => ({ name, in: 'query', schema: text })));
      }
      if (method === 'get' && path === '/trackers/{id}/heatmap/members') {
        operation.parameters.push({ name: 'month', in: 'query', required: true, schema: text });
      }
      if (method === 'get' && path === '/trackers/{id}/days/{date}') {
        operation.parameters.push({ name: 'memberId', in: 'query', schema: text });
      }
      if (method === 'get' && path === '/chat/conversations/{id}/messages') {
        operation.parameters.push(...['before','after'].map(name => ({ name, in: 'query', schema: text })));
      }
      if (method === 'get' && path === '/chat/contacts') {
        operation.parameters.push({ name: 'trackerId', in: 'query', required: true, schema: text }, { name: 'after', in: 'query', schema: text });
      }
      if (method === 'get' && path === '/inbox/items') {
        operation.parameters.push(...['type','cursor'].map(name => ({ name, in: 'query', schema: text })));
      }
      if (method === 'get' && path === '/admin/audit') operation.parameters.push({ name: 'cursor', in: 'query', schema: text });
      if (method === 'get' && path === '/auth/google/callback') {
        operation.parameters.push(...['code','state','error'].map(name => ({ name, in: 'query', schema: text })));
      }
      if (body) operation.requestBody = { required: true, content: json(body) };
      operation.responses = {
        [status]: { description: status === 204 ? 'No content' : status === 303 ? 'Redirect' : 'Successful response', ...(response ? { content: json(response) } : {}) },
        default: { description: 'Request failed', content: { 'application/problem+json': { schema: ref('Problem') } } },
      };
    }
    writeFileSync('../../packages/api-client/openapi.json', JSON.stringify(document, null, 2) + '\n');
  } finally { await app.close(); }
}

void run();
