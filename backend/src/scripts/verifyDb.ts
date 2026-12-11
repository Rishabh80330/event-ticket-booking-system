import path from 'path';
import dotenv from 'dotenv';
import { connectDatabase, disconnectDatabase, sanitizeMongoError } from '../config/db';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function verifyMongoConnection(): Promise<void> {
  try {
    const conn = await connectDatabase();
    const db = conn.connection.db;

    if (!db) {
      throw new Error('Mongoose connected, but database handle is unavailable.');
    }

    const pingResult = await db.admin().ping();
    console.log(
      `[VerifyDB] Success: connected to MongoDB Atlas database "${conn.connection.name}" (ping ok=${String(
        pingResult.ok
      )}).`
    );
  } catch (error) {
    console.error(`[VerifyDB] Failure: ${sanitizeMongoError(error)}`);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

void verifyMongoConnection();
