import "server-only";
import mongoose from "mongoose";
import { databaseUri } from "./env";

/** Used when the address names no database; MongoDB would fall back to "test". */
const DEFAULT_DATABASE = "vithana";

// Kept on globalThis so that hot reloading in development reuses it too.
const store = globalThis as typeof globalThis & {
  vithanaDatabase?: Promise<typeof mongoose>;
};

/** Call before every database operation. One warm instance shares one pool. */
export function connectDatabase(): Promise<typeof mongoose> {
  store.vithanaDatabase ??= connect().catch((error: unknown) => {
    // Forget the failure so that the next request tries again.
    store.vithanaDatabase = undefined;
    throw error;
  });
  return store.vithanaDatabase;
}

export async function disconnectDatabase(): Promise<void> {
  store.vithanaDatabase = undefined;
  await mongoose.disconnect();
}

async function connect() {
  const uri = databaseUri();
  const named = /^[^/]+\/\/[^/]+\/[^?]/.test(uri);
  return mongoose.connect(uri, {
    ...(named ? {} : { dbName: DEFAULT_DATABASE }),
    // Many serverless instances share one Atlas connection limit.
    maxPoolSize: 5,
    minPoolSize: 0,
    maxIdleTimeMS: 60_000,
    serverSelectionTimeoutMS: 5_000,
    socketTimeoutMS: 30_000,
    // Fail at once instead of queueing work when there is no connection.
    bufferCommands: false,
    // Collections and indexes are created only by `pnpm db:indexes`.
    autoCreate: false,
    autoIndex: false,
  });
}
