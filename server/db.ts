import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "./config.js";
import { AppError } from "./lib.js";
export const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString:
      env.DATABASE_URL ||
      "postgresql://unconfigured:unconfigured@127.0.0.1:5432/unconfigured",
    connectionTimeoutMillis: 5000,
    max: 5,
  }),
});
export function requireDatabase() {
  if (!env.AUTH_ENABLED)
    throw new AppError(
      503,
      "Community accounts are disabled. Configure PostgreSQL and AUTH_ENABLED.",
      "COMMUNITY_DISABLED",
    );
  return db;
}
