const { readFileSync, writeFileSync } = require('node:fs');
const targets = process.argv.slice(2);
if (targets.length !== 3 || targets.some(host => !/^[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?)+$/.test(host))) {
  throw new Error('Pass three exact hostnames: <web-host> <admin-host> <api-host>.');
}
const [web, admin, api] = targets;
for (const [app, hostname] of [['web', web], ['admin', admin]]) {
  const path = 'apps/' + app + '/vercel.json';
  const config = JSON.parse(readFileSync(path, 'utf8'));
  config.rewrites = [
    { source: '/api/:path*', has: [{ type: 'host', value: hostname.replaceAll('.', '\\.') }], destination: 'https://' + api + '/api/:path*' },
    ...config.rewrites.filter(rule => !rule.has?.some(condition => condition.type === 'host' && condition.value === hostname.replaceAll('.', '\\.'))),
  ];
  writeFileSync(path, JSON.stringify(config, null, 2) + '\n');
}
