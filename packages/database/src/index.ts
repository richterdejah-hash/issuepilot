import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { issuepilotPrisma?: PrismaClient };

export const prisma = globalForPrisma.issuepilotPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.issuepilotPrisma = prisma;
}

export * from "@prisma/client";
