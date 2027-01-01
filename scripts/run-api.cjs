process.loadEnvFile('.env.local');
if (process.argv.includes('--test')) {
  const url = new URL(process.env.DATABASE_URL);
  if (!['127.0.0.1','localhost'].includes(url.hostname) || url.pathname !== '/dblue') {
    throw new Error('The browser test server requires the local development database configuration.');
  }
  url.pathname = '/dblue_test';
  process.env.DATABASE_URL = url.toString();
}
require('../apps/api/dist/main.js');
