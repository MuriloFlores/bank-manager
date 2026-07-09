import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../../app/generated/prisma/client'

// Prisma 7 não instancia mais o client a partir só de DATABASE_URL — exige
// um driver adapter explícito. prisma.config.ts (usado pela CLI: migrate,
// generate, validate) não alimenta isso; o client em runtime precisa do seu
// próprio adapter.
const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  throw new Error('DATABASE_URL não definida — confira o .env (veja .env.example).')
}
const adapter = new PrismaPg(connectionString)

// Evita criar uma nova PrismaClient a cada hot-reload em dev (Nuxt/Vite
// reimporta módulos com frequência) — sem isso, cada save esgota o pool de
// conexões do Postgres depois de algumas dezenas de reloads.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}
