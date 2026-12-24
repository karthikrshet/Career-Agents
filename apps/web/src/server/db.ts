import "server-only";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { databaseUrl } from "./config";

const store = globalThis as typeof globalThis & { careerAgentsDb?: PrismaClient };

/** The database client, created on first use. Throws when no database is configured. */
export function db(): PrismaClient {
  if (store.careerAgentsDb) return store.careerAgentsDb;
  const connectionString = databaseUrl();
  if (!connectionString) throw new Error("DATABASE_URL is not configured.");
  // One client per server process. Serverless instances handle few requests at a time, so the pool stays small.
  store.careerAgentsDb = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: Number(process.env.DATABASE_POOL_SIZE) || 5, connectionTimeoutMillis: 10_000 }) });
  return store.careerAgentsDb;
}
