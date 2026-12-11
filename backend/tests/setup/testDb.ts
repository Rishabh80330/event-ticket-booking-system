import path from 'path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { sanitizeMongoError } from '../../src/config/db';

const REQUIRED_TEST_DB_NAME = 'eventease_test';

export async function connectTestDatabase(): Promise<typeof mongoose> {
  process.env.NODE_ENV = 'test';
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });

  const testUri = (process.env.MONGODB_TEST_URI ?? '').trim();
  const devUri = (process.env.MONGODB_URI ?? '').trim();

  if (!testUri) {
    throw new Error('Test setup aborted: MONGODB_TEST_URI is not configured.');
  }

  if (devUri && testUri === devUri) {
    throw new Error('Test setup aborted: MONGODB_TEST_URI must not match MONGODB_URI.');
  }

  try {
    const conn = await mongoose.connect(testUri, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 5,
      minPoolSize: 0,
      serverMonitoringMode: 'poll',
    });

    const dbName = conn.connection.name;
    if (dbName !== REQUIRED_TEST_DB_NAME) {
      await disconnectTestDatabase();
      throw new Error(
        `Test setup aborted: resolved database "${dbName}" is not "${REQUIRED_TEST_DB_NAME}".`
      );
    }

    return conn;
  } catch (error) {
    throw new Error(`Failed to connect to test database: ${sanitizeMongoError(error)}`);
  }
}

export async function clearTestDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 0 || !mongoose.connection.db) {
    return;
  }

  const dbName = mongoose.connection.name;
  if (dbName !== REQUIRED_TEST_DB_NAME) {
    throw new Error(
      `Refusing to clean up database "${dbName}": expected "${REQUIRED_TEST_DB_NAME}".`
    );
  }

  const collections = await mongoose.connection.db.collections();
  const userCollections = collections.filter(
    (collection) => !collection.collectionName.startsWith('system.')
  );

  await Promise.all(userCollections.map((collection) => collection.deleteMany({})));
}

export async function disconnectTestDatabase(): Promise<void> {
  await Promise.all(
    mongoose.connections.map(async (conn) => {
      if (conn.readyState !== 0) {
        const client = typeof conn.getClient === 'function' ? conn.getClient() : undefined;
        await conn.close(true);
        if (client) {
          await client.close(true);
        }
      }
    })
  );

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
