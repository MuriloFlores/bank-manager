# Scaffold inicial do bank-manager

## Contexto

O repositório continha `CLAUDE.md` (regras de tutoria) escrito para um projeto
anterior ("Zelo", sistema de gestão de igreja, Go + Vue/Quasar em monorepo) e
`ESPECIFICACAO_CONTACERTA.md`, a especificação já fechada de um novo projeto:
um simulador bancário de transferências ("ContaCerta") em Nuxt 3/4 full-stack.

Este documento cobre apenas o trabalho de **infraestrutura e scaffolding**
necessário pra sair do zero: renomear identificadores técnicos do projeto pra
`bank-manager`, adaptar o `CLAUDE.md` pro stack e estrutura reais, inicializar
o projeto Nuxt com as dependências da especificação, configurar Docker,
git e CI. Não inclui nenhuma lógica de negócio (cálculo de taxa, transferência
atômica, autenticação) — isso é trabalho de sessões futuras, em modo tutor,
conforme já definido no `CLAUDE.md`.

## Escopo

**Dentro:**
- Mover `ESPECIFICACAO_CONTACERTA.md` para `docs/especificacao.md`
- Reescrever `CLAUDE.md` para o stack Nuxt full-stack (sem monorepo, sem Go)
- Inicializar projeto Nuxt 4 com pnpm, TypeScript
- Instalar (sem configurar regra de negócio): Prisma, `@nuxtjs/tailwindcss`,
  Zod, Vitest + `@vue/test-utils`
- `docker-compose.yml` com serviço único de Postgres
- `.env.example`, `.gitignore`
- `git init` + primeiro commit, sem trailer `Co-Authored-By`
- Pipeline de CI básica (GitHub Actions): install → lint → typecheck → test

**Fora (sessões futuras, em modo tutor):**
- Schema Prisma com os modelos `User`/`Account`/`Transaction`
- `server/api/**`, `server/services/**`, `server/repositories/**`
- Componentes Vue de login, dashboard, extrato
- Dockerfile da aplicação (app roda local via `pnpm dev` por enquanto)
- Deploy ou build de imagem em CI

## Decisões

### Nome do projeto
Renomear afeta apenas identificadores técnicos: `package.json.name`, título
do `CLAUDE.md`, nome de serviço no `docker-compose.yml`. O nome de produto
"ContaCerta" usado dentro da especificação (voltado ao usuário final do app)
não muda.

### Autoria git
Commits feitos durante esta sessão de scaffolding não incluem
`Co-Authored-By: Claude` — autoria fica só do usuário (config git global
já existente). Esta é uma decisão pontual desta sessão, revisitável se o
usuário pedir diferente no futuro.

### Gerenciador de pacotes: pnpm
Ativado via `corepack enable && corepack prepare pnpm@latest --activate`
(Node 22 já traz corepack embutido — não precisa instalar pnpm à parte).
Motivo registrado no próprio `CLAUDE.md`: pnpm usa um store
content-addressable com symlinks em vez de copiar `node_modules` por
projeto (mais rápido, menos disco), e seu hoisting mais estrito evita a
classe de bug "funciona local, quebra no CI" causada por um pacote usado
no código mas nunca declarado como dependência direta.

### Banco de dados: Postgres via docker-compose
A especificação permite SQLite pra agilizar, mas o usuário optou por já
usar Postgres em container — evita re-trabalho de migração depois e é
mais fiel a produção. `docker-compose.yml` sobe só o banco (serviço
`db`, imagem `postgres:16-alpine`, volume nomeado, variáveis lidas de
`.env`). Sem Dockerfile da aplicação: o Nuxt roda local via `pnpm dev`
enquanto isso for mais rápido pra iterar.

### Estrutura de pastas
Nenhuma pasta de domínio (`server/api`, `server/services`, etc., da Seção 5
da especificação) é criada nesta sessão — isso nasce junto com a primeira
peça de lógica real, em modo tutor. O scaffold desta sessão é só Nuxt + libs
instaladas, sem schema nem configuração de domínio.

### CLAUDE.md adaptado
Mantém a estrutura e o espírito do documento original (modo tutor
socrático, válvula de escape "modo solução completa", log de progresso em
`docs/tutor-log.md`), trocando o conteúdo específico da stack anterior:

- **Escopo do tutor**: vale para `server/services/**`, handlers de
  `server/api/**` com lógica condicional, e componentes Vue com
  validação/chamada de API/regras de exibição. Não vale (pode ser
  entregue pronto) para `docker-compose.yml`, `.gitignore`, schema Prisma
  puramente estrutural, scaffolding inicial, configs de build
  (`nuxt.config.ts`, `tailwind.config`, `vitest.config`).
- **Leituras recomendadas**: trocadas de Go/Quasar para Nuxt/Vue 3/Prisma/
  Zod/Vitest.
- **Commits**: Conventional Commits com escopo por camada —
  `auth`, `account`, `transactions`, `ui`, `db`, `infra`, `docs` — no lugar
  dos domínios Go e do split `backend`/`web` (não existe mais monorepo).
- **Antes do push**: `pnpm lint`, `pnpm typecheck`, `pnpm test` no lugar de
  `go test ./...`.
- **Progresso entre sessões**: mesmo mecanismo (`docs/tutor-log.md`,
  append-only), com uma observação nova: não seguir o cronograma de dias
  da especificação de forma rígida (o usuário avança quando tiver tempo
  disponível) — mas sinalizar ao usuário quando um bloco de escopo
  equivalente a "um dia de trabalho" da especificação for concluído.
- **Referência**: aponta para `docs/especificacao.md` no lugar de
  `docs/plano-implantacao.md`.

### CI
`.github/workflows/ci.yml`, dispara em push e pull request. Um job único:
`pnpm install` → `pnpm lint` → `pnpm typecheck` → `pnpm test`. Sem deploy,
sem build/push de imagem Docker — é rede de segurança complementar à
checagem local, não substituta (mesmo princípio já presente no `CLAUDE.md`
original).

## Testes / verificação
Como este é trabalho de infraestrutura, "testar" aqui significa validar que
o setup funciona, não escrever testes de negócio:
- `pnpm install` roda sem erro
- `pnpm dev` sobe o Nuxt
- `docker compose up -d` sobe o Postgres e o Prisma consegue conectar
  (`pnpm dlx prisma db pull` ou equivalente não falha por conexão)
- `pnpm lint`, `pnpm typecheck`, `pnpm test` (mesmo sem testes de negócio
  ainda, o comando deve rodar e passar vazio)
- Primeiro commit criado sem `Co-Authored-By`
