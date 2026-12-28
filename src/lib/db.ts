import { Prisma, PrismaClient } from "@prisma/client";
import { databaseUrl } from "@/lib/config";

// Reuse one client across hot reloads in development.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// Raw queries here only read, lock rows, or count towards a rate limit, where counting twice is harmless.
const READS = new Set(["$queryRaw", "findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy"]);
/** The connection was already closed, or (57P01–57P03) the database said goodbye when the query reached it. */
const wasClosed = (e: unknown) =>
  (e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P1017" || (e.code === "P2010" && /57P0[1-3]/.test(e.message)))) || (e instanceof Prisma.PrismaClientUnknownRequestError && /"57P0[1-3]"/.test(e.message));

function createClient() {
  const url = databaseUrl();
  const client = new PrismaClient({
    ...(url && { datasourceUrl: url }),
    // The database is remote, so a multi-step save needs longer than the 5 s default.
    transactionOptions: { maxWait: 10_000, timeout: 30_000 },
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
  // When the database closes connections (a restart, a network change), Prisma keeps handing out the
  // dead ones and every query fails for minutes. Starting a transaction is what makes it throw a dead
  // connection away, so start empty ones until one works.
  async function dropDeadConnections() {
    for (let i = 0; i < 20; i++) {
      try {
        return await client.$transaction(async () => {});
      } catch (e) {
        if (!wasClosed(e)) throw e;
      }
    }
  }
  return client.$extends({
    query: {
      async $allOperations({ operation, args, query }) {
        for (let tries = 1; ; tries++) {
          try {
            return await query(args);
          } catch (e) {
            if (!wasClosed(e)) throw e;
            await dropDeadConnections();
            // Reading again is safe. A save is not repeated, because it may already have gone through.
            if (!READS.has(operation) || tries === 3) throw e;
          }
        }
      },
    },
  }) as unknown as PrismaClient; // only the behaviour changes, not the methods
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/** Prisma interactive transaction client type. */
export type Tx = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends"
>;
