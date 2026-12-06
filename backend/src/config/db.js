const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

/**
 * Connects Mongoose to MongoDB (or an optional local mongodb-memory-server for dev/test).
 * @param {string} [customUri]
 */
async function connectDB(customUri) {
  let uri = customUri || env.mongoUri;

  if (!customUri && env.useInMemoryDb) {
    const { createLocalMongoServer } = require('./mongoMemoryHelper');
    memoryServer = await createLocalMongoServer();
    uri = memoryServer.getUri('queueless');
    console.log(`[DB] Started local in-memory MongoDB at ${uri}`);
  }

  await mongoose.connect(uri);
  console.log(`[DB] Connected to MongoDB (${mongoose.connection.name})`);
  return mongoose.connection;
}

/**
 * Gracefully disconnects Mongoose and stops in-memory server if running.
 */
async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
