import 'dotenv/config';
import app from './app';
import { connectDatabase, disconnectDatabase, sanitizeMongoError } from './config/db';

const PORT = Number(process.env.PORT) || 5000;

async function startServer(): Promise<void> {
  try {
    const conn = await connectDatabase();
    console.log(`[MongoDB] Connected to database "${conn.connection.name}".`);

    const server = app.listen(PORT, () => {
      console.log(`[Server] Listening on port ${PORT}`);
    });

    const shutdown = async () => {
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    console.error(`[Startup] ${sanitizeMongoError(error)}`);
    process.exit(1);
  }
}

void startServer();
