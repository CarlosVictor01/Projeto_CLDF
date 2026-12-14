import "dotenv/config"
import { PrismaClient } from "@prisma/client"

const shared = globalThis as typeof globalThis & { cldfPrisma?: PrismaClient }
export const prisma = (shared.cldfPrisma ??= new PrismaClient())
