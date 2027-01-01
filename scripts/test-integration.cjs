const { spawnSync } = require('node:child_process');
process.loadEnvFile('.env.local');
const url = new URL(process.env.DATABASE_URL);
if (!['127.0.0.1','localhost'].includes(url.hostname) || url.pathname !== '/dblue') {
  throw new Error('The integration suite requires the local development database configuration.');
}
url.pathname = '/dblue_test';
const result = spawnSync(process.execPath, [
  process.env.npm_execpath, '--filter', '@dblue/api', 'test:integration',
], { env: { ...process.env, DATABASE_URL: url.toString() }, stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
