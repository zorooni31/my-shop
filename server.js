'use strict';
const path = require('node:path');
const { createApp } = require('./lib/app');
const env = process.env, port = Number(env.PORT) || 3000;
// START.bat sets this: the shop listens on this computer only, and the owner picks the password in the browser.
const local = env.LOCAL_SETUP === '1';
// Railway: without a volume every order would vanish on the next deploy, so refuse to start.
const railway = !!env.RAILWAY_ENVIRONMENT_NAME;
if (railway && !env.RAILWAY_VOLUME_MOUNT_PATH) { console.error('No volume attached. In Railway add a Volume to this service (mount path /data), then redeploy.'); process.exit(1); }
const { server, db } = createApp({ dataDir: env.RAILWAY_VOLUME_MOUNT_PATH || env.DATA_DIR || path.join(__dirname, 'data'), password: env.ADMIN_PASSWORD, siteUrl: env.SITE_URL, trustProxy: railway || env.TRUST_PROXY === '1', localSetup: local });
server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. The store may already be running: http://localhost:${port}` : e);
  process.exit(1);
});
server.listen({ port, ...(local ? { host: 'localhost' } : {}) }, () => {
  console.log(`Store: http://localhost:${port}`);
  console.log(`Admin: http://localhost:${port}/admin`);
  if (db.firstPassword && !env.ADMIN_PASSWORD) console.log(`\n==============================\nADMIN PASSWORD: ${db.firstPassword}\n==============================\n(shown only once, save it)`);
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { server.close(() => { db.close(); process.exit(0); }); server.closeIdleConnections(); });
