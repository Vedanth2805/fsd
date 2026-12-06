const app = require('./app');
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { seedDemoData } = require('./services/seedService');

let server;

async function startServer() {
  try {
    await connectDB();
    if (process.env.SEED_ON_START === 'true' && env.nodeEnv !== 'production') {
      await seedDemoData();
    }
    server = app.listen(env.port, () => {
      console.log(`[Server] QueueLess API listening on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('[Server] Failed to start:', err.message);
    process.exit(1);
  }
}

async function shutdown() {
  console.log('\n[Server] Shutting down gracefully...');
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

startServer();
