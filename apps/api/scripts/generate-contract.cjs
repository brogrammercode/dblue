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
const schemas = {
  Account: obj({ id: text, email: text, name: text, admin: boolean }),
  AdminAccount: obj({ id: text, email: text, name: text, admin: boolean, enabled: boolean, linked: boolean }),
  Bootstrap: obj({ googleClientId: nullable(text), setupAvailable: boolean }),
  Workspace: obj({ enabledTools: arr(text), batchSize: integer, concurrency: integer, workspaceStaleMs: integer, trackerStaleMs: integer, retentionMs: integer }),
  TrackerItem: obj({ ...trackerFields, status: { type: 'string', enum: ['active', 'archived'] } }, []),
  Tracker: obj({ ...trackerFields, timeZone: text, archived: boolean }),
  Heatmap: obj({ today: text, start: text, timeZone: text, days: arr(text), completed: integer, current: integer, longest: integer }),
  Member: obj({ id: text, name: text, email: text }),
  Setting: obj({ key: text, category: text, label: text, value: {}, revision: integer }),
  SecretMeta: obj({ key: text, category: text, label: text, configured: boolean, revision: integer }),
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
  ['put','/trackers/{id}/check-ins/{date}',200,obj({ date: text, complete: boolean }),obj({ complete: boolean })],
  ['get','/trackers/{id}/members',200,arr(ref('Member'))],
  ['post','/trackers/{id}/members',204,null,obj({ email: text })],
  ['delete','/trackers/{id}/members/{member}',204],
];

async function run() {
  const app = await createApp();
  try {
    const document = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('Dblue API').setVersion('1').addCookieAuth('__Host-dblue-session').build());
    document.components.schemas = { ...document.components.schemas, ...schemas };
    const operations = Object.values(document.paths).reduce((total,path) => total + Object.keys(path).length, 0);
    if (operations !== definitions.length) throw new Error('Update contract definitions for the changed API endpoints.');
    for (const [method,path,status,response,body,publicRoute] of definitions) {
      const operation = document.paths['/api/v1' + path]?.[method];
      if (!operation) throw new Error('Missing operation: ' + method + ' ' + path);
      operation.security = publicRoute ? [] : [{ cookie: [] }];
      operation.parameters = [...path.matchAll(/\{(\w+)\}/g)].map(([,name]) => ({ name, in: 'path', required: true, schema: text }));
      if (method === 'get' && path === '/trackers') {
        operation.parameters.push(...['fields','archived','cursor','limit'].map(name => ({ name, in: 'query', schema: name === 'limit' ? integer : text })));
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
