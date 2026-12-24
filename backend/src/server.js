import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createDb } from './db.js';
import { createAuthGateway } from './services/authGateway.js';

const config = loadConfig();
const db = createDb(config.databaseUrl, config.databaseCaFile);
const app = createApp({
  db,
  auth: createAuthGateway(config),
  corsOrigins: config.corsOrigins,
  trustProxy: config.trustProxy,
});

const server = app.listen(config.port, (error) => {
  if (error) throw error;
  console.log(`FinID API is running on http://localhost:${config.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => db.close()));
}
