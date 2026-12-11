import mongoose from 'mongoose';

let listenersRegistered = false;

export function sanitizeMongoError(error: unknown): string {
  const rawMessage = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return rawMessage.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, '[REDACTED_MONGODB_URI]');
}

function registerConnectionListeners(): void {
  if (listenersRegistered) {
    return;
  }

  mongoose.connection.on('error', (err) => {
    console.error(`[MongoDB] Connection error: ${sanitizeMongoError(err)}`);
  });

  mongoose.connection.on('disconnected', () => {
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[MongoDB] Disconnected.');
    }
  });

  listenersRegistered = true;
}

export async function connectDatabase(uriOverride?: string): Promise<typeof mongoose> {
  const uri = (uriOverride ?? process.env.MONGODB_URI ?? '').trim();

  if (!uri) {
    throw new Error('MONGODB_URI is not configured in the environment.');
  }

  const isTestEnv = process.env.NODE_ENV === 'test';
  const testUri = process.env.MONGODB_TEST_URI?.trim();

  if (!isTestEnv && testUri && uri === testUri) {
    throw new Error('Development connection refused: MONGODB_URI must not point to MONGODB_TEST_URI.');
  }

  registerConnectionListeners();

  try {
    const connection = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });

    const dbName = connection.connection.name;
    if (!isTestEnv && dbName.toLowerCase().endsWith('_test')) {
      await mongoose.disconnect();
      throw new Error(`Development connection refused: target database "${dbName}" appears to be a test database.`);
    }

    return connection;
  } catch (error) {
    throw new Error(`Failed to connect to MongoDB: ${sanitizeMongoError(error)}`);
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
