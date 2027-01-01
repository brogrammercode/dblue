const { randomBytes } = require('node:crypto');
const { existsSync, writeFileSync } = require('node:fs');

if (!existsSync('.env.local')) {
  const runtime = randomBytes(24).toString('hex');
  const migration = randomBytes(24).toString('hex');
  const setup = randomBytes(32).toString('hex');
  writeFileSync('.env.local', [
    'DBL_LOCAL_MIGRATION_PASSWORD=' + migration,
    'DBL_LOCAL_RUNTIME_PASSWORD=' + runtime,
    'DATABASE_URL=postgresql://dblue_runtime:' + runtime + '@127.0.0.1:55432/dblue?sslmode=disable',
    'INITIAL_ADMIN_SETUP_TOKEN=' + setup,
    '',
  ].join('\n'), { flag: 'wx', mode: 0o600 });
  console.log('Created local .env.local with fresh credentials.');
} else {
  console.log('Using the existing .env.local.');
}
