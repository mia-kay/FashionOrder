/**
 * Isolated Development Runner with Temporary Local MongoDB Instance
 *
 * Safeguards:
 * 1. Spawns an ephemeral local MongoDB Community Server instance using temporary local storage.
 * 2. Explicitly enforces that MONGODB_URI is strictly 127.0.0.1 loopback before loading server.js.
 * 3. Never contacts MongoDB Atlas or uses external credentials.
 * 4. Implements clean, graceful shutdown of both Express HTTP server and MongoDB process.
 * 5. Leaves existing production files and architecture untouched.
 */

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

async function start(customPort) {
  console.log('\n[FashionOrder Test Environment]: Starting temporary local MongoDB instance...');

  // Start ephemeral MongoDB instance using temporary local storage
  const mongod = await MongoMemoryServer.create({
    instance: {
      dbName: 'fashionorder_test',
    },
  });

  const uri = mongod.getUri();

  // Safeguard: explicitly ensure the URI is strictly local loopback, zero Atlas access
  if (!uri.startsWith('mongodb://127.0.0.1') && !uri.startsWith('mongodb://localhost')) {
    await mongod.stop();
    throw new Error(`CRITICAL: Temporary database URI must be local loopback! Received: ${uri}`);
  }

  console.log(`[FashionOrder Test Environment]: Temporary MongoDB running at: ${uri}`);
  console.log('[FashionOrder Test Environment]: Safeguard verified — zero Atlas connection permitted.');

  // Set MONGODB_URI in process environment before requiring existing server.js
  process.env.MONGODB_URI = uri;
  process.env.PORT = customPort || process.env.PORT || '5000';
  process.env.NODE_ENV = 'test'; // Allows runner to manage HTTP server lifecycle

  // Require existing server.js — connects Mongoose to the temporary local URI
  const app = require('./server');

  // Wait for Mongoose to complete connection to the local instance
  if (mongoose.connection.readyState !== 1) {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Mongoose connection timed out')), 10000);
      mongoose.connection.once('connected', () => {
        clearTimeout(timeout);
        resolve();
      });
      mongoose.connection.once('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });
  }

  const PORT = process.env.PORT;
  const server = await new Promise((resolve, reject) => {
    const s = app.listen(PORT, () => {
      console.log(`[FashionOrder Test Environment]: Express server running on port ${PORT}`);
      console.log('[FashionOrder Test Environment]: Ready for isolated testing.');
      resolve(s);
    });
    s.once('error', reject);
  });

  // Graceful shutdown helper
  let isShuttingDown = false;
  const stop = async () => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log('\n[FashionOrder Test Environment]: Shutting down Express server and temporary MongoDB...');

    return new Promise((resolve) => {
      server.close(async () => {
        console.log('[FashionOrder Test Environment]: Express HTTP server closed.');
        try {
          await mongoose.disconnect();
          console.log('[FashionOrder Test Environment]: Mongoose disconnected.');
          await mongod.stop();
          console.log('[FashionOrder Test Environment]: Temporary MongoDB instance stopped.');
          resolve();
        } catch (err) {
          console.error('[FashionOrder Test Environment]: Error stopping database:', err);
          resolve();
        }
      });
    });
  };

  const handleSignal = async (signal) => {
    console.log(`\n[FashionOrder Test Environment]: Received ${signal}.`);
    await stop();
    process.exit(0);
  };

  process.on('SIGINT', () => handleSignal('SIGINT'));
  process.on('SIGTERM', () => handleSignal('SIGTERM'));

  return { server, mongod, uri, stop };
}

if (require.main === module) {
  start().catch((err) => {
    console.error('[FashionOrder Test Environment Error]:', err);
    process.exit(1);
  });
}

module.exports = { start };
