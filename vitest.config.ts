import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import 'dotenv/config'

// `~` é o alias que o Nuxt resolve pra `app/` (onde o Prisma gera o client,
// ver prisma/schema.prisma). O Nuxt injeta isso automaticamente em dev/build
// e no tsconfig gerado (por isso o typecheck não reclamava), mas o `vitest`
// rodando fora do contexto do Nuxt precisa da mesma resolução declarada aqui.
//
// `dotenv/config` carrega o `.env` pra `process.env` — o Nuxt faz isso
// sozinho em dev/build, mas o Vitest roda fora desse contexto e nunca lia
// DATABASE_URL, quebrando qualquer teste que toque server/utils/prisma.ts.
export default defineConfig({
  resolve: {
    alias: {
      '~': fileURLToPath(new URL('./app', import.meta.url)),
      '@': fileURLToPath(new URL('./app', import.meta.url)),
    },
  },
})
