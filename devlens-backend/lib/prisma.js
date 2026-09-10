import { PrismaClient } from "@prisma/client";

// Next.js dev mode mein har hot-reload pe naya PrismaClient na bane,
// isliye globalThis pe cache karte hain
const globalForPrisma = globalThis;

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
