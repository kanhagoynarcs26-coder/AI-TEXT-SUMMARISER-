import { createBackendApp } from './app.js';
import { env } from './config/env.js';
import { closePool } from './db/pool.js';

const app = createBackendApp();
const server = app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`Backend API listening on port ${env.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}. Closing HTTP server and database pool...`);
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
