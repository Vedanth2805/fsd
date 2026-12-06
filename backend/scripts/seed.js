const { connectDB, disconnectDB } = require('../src/config/db');
const { seedDemoData } = require('../src/services/seedService');

async function run() {
  await connectDB();
  await seedDemoData();
  await disconnectDB();
}

run().catch(async (err) => {
  console.error('[Seed] Failed:', err);
  await disconnectDB();
  process.exit(1);
});
