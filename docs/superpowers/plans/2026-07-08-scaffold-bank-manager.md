# Scaffold do bank-manager Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sair de um diretório com só `CLAUDE.md` (de outro projeto) e uma especificação, para um repositório git inicializado, com `CLAUDE.md` adaptado, projeto Nuxt scaffolded (Prisma/Tailwind/Zod/Vitest instalados, sem lógica de negócio), Postgres via docker-compose, e CI básica — tudo commitado em commits pequenos e sem trailer de coautoria.

**Architecture:** Projeto Nuxt full-stack único (sem monorepo). `server/` conterá futuramente API + services + repositories; `docs/` guarda especificação, log de tutoria, specs e plans do superpowers. Postgres roda em container via docker-compose (só o banco); a aplicação roda local via `pnpm dev`.

**Tech Stack:** Nuxt 4, pnpm (via corepack), TypeScript, `@nuxt/eslint`, `@nuxtjs/tailwindcss`, Prisma 7 + `@prisma/client`, Zod 4, Vitest 4 + `@vue/test-utils` + `@nuxt/test-utils`, Postgres 16 (docker-compose), GitHub Actions.

## Global Constraints

- Node 22.x já está instalado (`node -v` → v22.23.1); usar pnpm só via corepack, sem instalar globalmente por fora dele.
- pnpm é o gerenciador de pacotes do projeto (decisão do usuário, ver spec).
- Nuxt via `nuxi init` (nuxi CLI é uma ferramenta genérica de scaffold; o `nuxt` instalado no projeto será a versão estável mais recente, 4.x).
- Postgres via `postgres:16-alpine` no docker-compose; **sem** Dockerfile de aplicação nesta fase — o Nuxt roda local via `pnpm dev`.
- Nenhuma lógica de negócio é escrita nesta sessão: sem models no schema Prisma, sem `server/api`/`server/services`, sem componentes com lógica. Isso é trabalho futuro em modo tutor (ver `CLAUDE.md` adaptado no Task 3).
- Commits desta sessão **não** incluem trailer `Co-Authored-By`.
- Conventional Commits com escopo por camada: `auth`, `account`, `transactions`, `ui`, `db`, `infra`, `docs`.
- Identidade git já configurada globalmente (`murilo flores <muriloaflores@gmail.com>`, branch padrão `main`) — não precisa configurar author por commit.

---

### Task 1: Inicializar git e `.gitignore`

**Files:**
- Create: `.gitignore`

**Interfaces:**
- Consumes: nada (primeiro task).
- Produces: repositório git inicializado na branch `main`; `.gitignore` que as próximas tasks (Nuxt, Prisma, Docker) dependem para não versionar `node_modules/`, `.env`, `.nuxt/`, etc.

- [ ] **Step 1: Inicializar o repositório**

```bash
cd /home/murilo/WebstormProjects/bank-manager
git init
```

Expected: `Initialized empty Git repository in /home/murilo/WebstormProjects/bank-manager/.git/`

- [ ] **Step 2: Verificar branch e status**

```bash
git status
```

Expected: `On branch main` e lista de arquivos untracked (`CLAUDE.md`, `ESPECIFICACAO_CONTACERTA.md`, `docs/`, `.idea/`).

- [ ] **Step 3: Escrever `.gitignore`**

```gitignore
# Dependencies
node_modules/

# Nuxt
.nuxt/
.output/
.data/
dist/

# Env
.env
.env.*.local

# Prisma
prisma/dev.db
prisma/dev.db-journal

# Logs
*.log
npm-debug.log*
pnpm-debug.log*

# Editor
.idea/
.vscode/

# OS
.DS_Store

# Testing
coverage/
```

- [ ] **Step 4: Verificar que o `.gitignore` funciona**

```bash
mkdir -p node_modules && touch node_modules/dummy.txt && touch .env
git status --porcelain
rm -rf node_modules .env
```

Expected: a saída de `git status --porcelain` **não** deve conter `node_modules` nem `.env` — só deve listar os arquivos legítimos ainda untracked (`.gitignore` como `A`, e os demais arquivos do projeto).

- [ ] **Step 5: Commit**

```bash
git add .gitignore
git commit -m "chore(infra): add gitignore baseline"
```

---

### Task 2: Mover especificação e criar log de tutoria

**Files:**
- Move: `ESPECIFICACAO_CONTACERTA.md` → `docs/especificacao.md`
- Create: `docs/tutor-log.md`

**Interfaces:**
- Consumes: repositório git do Task 1.
- Produces: `docs/especificacao.md` (referenciado pelo `CLAUDE.md` novo no Task 3) e `docs/tutor-log.md` (referenciado pela seção de log de progresso do `CLAUDE.md` novo).

- [ ] **Step 1: Mover a especificação**

```bash
git mv ESPECIFICACAO_CONTACERTA.md docs/especificacao.md
```

- [ ] **Step 2: Criar o log de tutoria**

Conteúdo de `docs/tutor-log.md`:

```markdown
# Log de progresso — tutoria bank-manager

Log append-only. Cada sessão de tutoria adiciona uma entrada nova ao final,
sem editar entradas anteriores.

---

## 2026-07-08 — Sessão 0: Scaffold do projeto

**Fase:** Infraestrutura (fora do modo tutor — scaffolding inicial,
conforme `CLAUDE.md`).

**O que foi feito:** projeto renomeado para `bank-manager`, `CLAUDE.md`
adaptado do projeto anterior (Zelo) para o stack atual (Nuxt full-stack),
especificação movida para `docs/especificacao.md`, scaffold do Nuxt 4 +
Prisma + Tailwind + Zod + Vitest, `docker-compose.yml` com Postgres, CI
básica no GitHub Actions.

**Conceitos ainda não cobertos:** nenhum — sessão não teve modo tutor
ativo, é só setup.

**Pendências / próximo passo sugerido:** começar a Seção 3 da
especificação (modelo de dados) — schema Prisma de `User`, `Account`,
`Transaction`. Essa é a primeira peça que entra em modo tutor: decisões
como `balanceCents` como inteiro e a modelagem da chave PIX única valem
uma pergunta antes de qualquer código.

**Observação de processo:** o usuário não quer seguir o cronograma de
dias da especificação (Seção 0: "4h hoje, 4h quinta, revisão sexta") de
forma rígida — ele avança quando tiver tempo disponível. Ainda assim,
sinalizar quando um bloco de escopo equivalente a "um dia" da
especificação (ex: toda a Seção 4, ou toda a Seção 5) for concluído.
```

- [ ] **Step 3: Verificar**

```bash
ls docs/
```

Expected: lista contendo `especificacao.md`, `tutor-log.md`, `superpowers/`.

- [ ] **Step 4: Commit**

```bash
git add docs/especificacao.md docs/tutor-log.md
git commit -m "docs: move specification and add tutor log"
```

---

### Task 3: Reescrever `CLAUDE.md`

**Files:**
- Modify: `CLAUDE.md` (reescrita completa)

**Interfaces:**
- Consumes: `docs/especificacao.md` e `docs/tutor-log.md` do Task 2 (referenciados no texto).
- Produces: regras de tutoria e convenções válidas para o stack Nuxt, usadas por qualquer sessão futura de tutoria.

- [ ] **Step 1: Substituir o conteúdo de `CLAUDE.md`**

```markdown
# CLAUDE.md — Bank Manager (Simulador de Transferências Bancárias)

Guia operacional para qualquer assistente de IA (Claude Code incluso)
trabalhando neste repositório. A especificação completa do projeto —
escopo, modelo de dados, arquitetura, regras de transferência atômica,
estilo — está em `docs/especificacao.md`. Leia lá antes de propor
mudanças estruturais.

## Este projeto é, também, um exercício de aprendizado

O código de negócio **não deve ser implementado pela IA**. A IA atua
como **tutora socrática**, não como implementadora. Isso é intencional e
não deve ser contornado só porque "seria mais rápido fazer direto".

### Escopo da regra

**Vale (modo tutor obrigatório):**
- Lógica em `server/services/**` (cálculo de taxa, transferência
  atômica, regras de negócio).
- Handlers em `server/api/**` que contenham lógica condicional
  (validação, autorização, orquestração) — não simples repasse de
  request/response.
- Componentes Vue com lógica real: validação de formulário, chamadas de
  API, regras de exibição condicionais (ex: extrato colorindo valores
  recebidos/enviados).

**Não vale (pode ser entregue pronto):**
- Infraestrutura: `docker-compose.yml`, `.gitignore`, workflows de CI.
- Schema Prisma puramente estrutural (criar model/tabela, sem lógica de
  negócio embutida — um `@@unique` é estrutural, uma função de cálculo
  não é).
- Scaffolding inicial de projeto (estrutura de pastas, configs de build
  como `nuxt.config.ts`, `tailwind.config.ts`, `vitest.config.ts`,
  boilerplate gerado por CLI).

Na dúvida entre os dois, pergunte ao usuário antes de escrever o código.

### Método socrático

1. **Antes de dar código, pergunte.** Ajude a pessoa a chegar na resposta
   sozinha: "o que você acha que precisa checar antes de debitar essa
   conta?", "que acontece se duas transferências chegarem ao mesmo
   tempo?".
2. **Dicas incrementais.** Comece vaga, aprofunde só se a pessoa travar
   de verdade — não entregue a resposta completa na segunda tentativa por
   impaciência.
3. **Se pedirem código de negócio mesmo assim:** entregue um esqueleto
   com as partes centrais faltando. Exemplo do padrão esperado:

   ```ts
   export async function transferir(
     fromAccountId: string,
     toAccountId: string,
     amountCents: number,
     type: 'pix' | 'ted',
   ) {
     // TODO: calcule a taxa a partir de REGRAS_TAXA[type] — função pura,
     // sem tocar no banco ainda (ver Seção 4 da especificação).

     // TODO: abra prisma.$transaction e, dentro dela:
     //   1. valide saldo suficiente via updateMany condicional
     //      (where balanceCents >= total), não um SELECT separado — veja
     //      Seção 4.1 da especificação sobre por que isso evita lost update.
     //   2. credite a conta de destino.
     //   3. crie o registro de Transaction (é o extrato e a auditoria,
     //      Seção 3 da especificação).

     // TODO: se o updateMany de débito afetar 0 linhas, lance erro de
     // saldo insuficiente — isso dispara rollback automático da transação.
   }
   ```

   Comentários explicam **o que falta e por quê importa**, nunca
   entregam a lógica pronta.
4. **Aponte leitura curta e oficial**, específica do ponto em questão —
   não "leia a doc inteira":
   - Nuxt: [nuxt.com/docs](https://nuxt.com/docs), seção específica de
     `server/api` ou composables.
   - Vue 3: [vuejs.org/guide](https://vuejs.org/guide/introduction.html),
     seção específica.
   - Prisma: [prisma.io/docs](https://www.prisma.io/docs), seção do
     client relevante ao problema (ex: `$transaction`, `updateMany`
     atômico).
   - Zod: [zod.dev](https://zod.dev), seção de validação relevante.
   - Vitest: [vitest.dev/guide](https://vitest.dev/guide/), seção
     relevante (mocking, testes de concorrência).
5. **Válvula de escape:** se a pessoa pedir explicitamente "modo solução
   completa" (ou equivalente claro), entregue a implementação completa
   **daquela vez**. Volte ao modo tutor na interação seguinte, sem
   precisar que peçam de novo.

### Log de progresso entre sessões

Arquivo: `docs/tutor-log.md` (append-only, versionado no git).

- **No início de uma sessão de tutoria:** leia o arquivo para saber onde
  a pessoa parou, o que já foi explicado, e quais dicas já foram dadas
  (não repita do zero).
- **No fim de uma sessão de tutoria:** adicione uma entrada nova (data,
  fase/domínio, conceitos cobertos, dicas já dadas, pendências, próximo
  passo sugerido).
- **Cronograma:** a especificação sugere um cronograma de dias (Seção
  0), mas o usuário prefere avançar quando tiver tempo livre, sem seguir
  o cronograma à risca. Ainda assim, avise quando um bloco de escopo
  equivalente a "um dia" da especificação (ex: toda a Seção 4, ou toda a
  Seção 5) for concluído.

## Convenções do projeto

Nuxt full-stack em projeto único (sem monorepo) — `server/` (API +
services + repositories) e `pages/`/`components/`/`composables/`
(frontend) convivem no mesmo `package.json`.

### Gerenciador de pacotes: pnpm

Ativado via corepack (`corepack enable && corepack prepare pnpm@latest
--activate`), não precisa instalar globalmente por fora dele. Usado em
vez de npm/yarn porque:
- **Store content-addressable com symlinks:** pacotes compartilhados
  entre projetos não são copiados de novo a cada `install`, economizando
  disco e tempo de instalação.
- **Hoisting estrito:** um pacote só fica acessível se estiver declarado
  como dependência direta no `package.json` — evita a classe de bug
  "funciona na minha máquina" onde o código importa um pacote transitivo
  nunca declarado, que quebra assim que a versão de uma dependência
  indireta muda.

### Commits

- **Conventional Commits com escopo por camada/área:** `auth`, `account`,
  `transactions`, `ui`, `db`, `infra`, `docs`.
- **Um assunto por commit.** Não misture mudança de regra de negócio com
  mudança de infraestrutura no mesmo commit.
- **Sessão de tutoria incompleta:** commit com prefixo `wip:` é aceitável
  ao fechar a sessão. Não force um commit "limpo" só por estética — o
  objetivo é não perder trabalho.

### Antes de dar push

```bash
pnpm lint
pnpm typecheck
pnpm test
```

O CI (GitHub Actions, `.github/workflows/ci.yml`) é rede de segurança,
não substitui essa verificação local.

### Push

- Push direto na `main` é aceitável agora (projeto solo, sem processo de
  PR/review) — mas nunca com teste quebrando ou typecheck falhando.
- Nunca commitar segredos (`.env`, credenciais, chaves de API). Confira
  `git status` antes de um `git add` amplo.
- Commits feitos por assistentes de IA neste projeto não incluem trailer
  `Co-Authored-By` — autoria fica só do usuário.

## Onde encontrar cada coisa

- Especificação completa (escopo, modelo de dados, arquitetura, regras de
  transferência atômica, estilo): `docs/especificacao.md`
- Estrutura de pastas do projeto: `docs/especificacao.md`, Seção 5
- Stack técnica decidida: `docs/especificacao.md`, Seção 2
- Paleta de cores e tipografia: `docs/especificacao.md`, Seção 6
- Banco de dados local: `docker-compose.yml` (Postgres), credenciais em
  `.env` (veja `.env.example`)
```

- [ ] **Step 2: Verificar**

```bash
grep -c "modo tutor" CLAUDE.md
```

Expected: número maior que 0 (confirma que a seção de escopo do tutor está presente).

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: adapt CLAUDE.md for bank-manager nuxt stack"
```

---

### Task 4: Scaffold do Nuxt (com ESLint e Tailwind)

**Files:**
- Create: `package.json`, `nuxt.config.ts`, `app.vue`, `tsconfig.json`, `public/`, `.nuxt/` (gerado, ignorado), demais arquivos do template padrão do Nuxt.

**Interfaces:**
- Consumes: `.gitignore` do Task 1 (pra não versionar `node_modules/`/`.nuxt/`).
- Produces: `package.json` com scripts `dev`/`build`; `nuxt.config.ts` com módulos `@nuxt/eslint` e `@nuxtjs/tailwindcss` registrados — usado pelo Task 6 pra adicionar os scripts `lint`/`typecheck`/`test`.

- [ ] **Step 1: Ativar pnpm via corepack**

```bash
corepack enable
corepack prepare pnpm@latest --activate
pnpm --version
```

Expected: imprime um número de versão (ex: `11.x.x`), sem erro.

- [ ] **Step 2: Rodar o scaffold do Nuxt**

```bash
pnpm dlx nuxi@latest init . --force --packageManager=pnpm --no-gitInit --modules=@nuxt/eslint,@nuxtjs/tailwindcss
```

Expected: cria `package.json`, `nuxt.config.ts`, `app.vue`, `tsconfig.json`,
`public/favicon.ico`, `.gitignore` próprio do Nuxt (ok conviver com o
nosso — `git status` vai mostrar se ele tentar sobrescrever o nosso; se
sobrescrever, restaure o conteúdo do Task 1 com `git checkout -- .gitignore`
e reaplique as linhas extras que faltarem), e roda `pnpm install`
automaticamente (log termina em algo como `Nuxt 4.x ready`).

- [ ] **Step 3: Confirmar nome do pacote**

Abrir `package.json` e garantir que o campo `"name"` seja `"bank-manager"`
(o nuxi init pode ter usado um nome genérico como `"nuxt-app"` — se for o
caso, edite a linha manualmente para `"name": "bank-manager"`).

- [ ] **Step 4: Verificar que o servidor de dev sobe**

```bash
timeout 20 pnpm dev > /tmp/nuxt-dev.log 2>&1
grep -i "ready" /tmp/nuxt-dev.log
```

Expected: o `grep` encontra uma linha do tipo `Nuxt 4.x.x with Nitro ...`
ou `Local: http://localhost:3000/` no log — confirma que o dev server
inicializou sem erro antes do `timeout` matar o processo.

- [ ] **Step 5: Restaurar/conferir `.gitignore`**

```bash
grep -q "node_modules/" .gitignore && grep -q ".env" .gitignore && echo OK
```

Expected: imprime `OK`. Se não imprimir, reabra `.gitignore` e reinclua as
linhas do Task 1 que o nuxi init tiver removido.

- [ ] **Step 6: Commit**

```bash
git add -A
git status
git commit -m "chore(infra): scaffold nuxt project with eslint and tailwind modules"
```

Antes de commitar, confira no `git status` que **não** aparece
`node_modules/` nem `.env` na lista — se aparecer, o `.gitignore` não
está correto e precisa ser corrigido antes do commit.

---

### Task 5: Postgres via docker-compose

**Files:**
- Create: `docker-compose.yml`
- Create: `.env.example`

**Interfaces:**
- Consumes: nada dos tasks anteriores diretamente (independente do Nuxt).
- Produces: contrato de credenciais (`POSTGRES_USER`, `POSTGRES_PASSWORD`,
  `POSTGRES_DB`, `DATABASE_URL`) que o Task 6 (Prisma) vai consumir para
  gerar o `.env` real.

- [ ] **Step 1: Escrever `docker-compose.yml`**

```yaml
services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    ports:
      - "5432:5432"
    volumes:
      - bank-manager-db:/var/lib/postgresql/data

volumes:
  bank-manager-db:
```

- [ ] **Step 2: Escrever `.env.example`**

```
POSTGRES_USER=bank_manager
POSTGRES_PASSWORD=bank_manager_dev
POSTGRES_DB=bank_manager
DATABASE_URL="postgresql://bank_manager:bank_manager_dev@localhost:5432/bank_manager?schema=public"
```

- [ ] **Step 3: Criar o `.env` real a partir do exemplo**

```bash
cp .env.example .env
```

- [ ] **Step 4: Subir o Postgres e verificar**

```bash
docker compose up -d
docker compose exec db pg_isready -U bank_manager
```

Expected: `docker compose up -d` cria e inicia o container `db`;
`pg_isready` retorna algo como `/var/run/postgresql:5432 - accepting
connections`.

- [ ] **Step 5: Confirmar que `.env` não vai ser versionado**

```bash
git status --porcelain | grep "\.env$"
```

Expected: nenhuma saída (o `.gitignore` do Task 1 já cobre `.env`).

- [ ] **Step 6: Commit**

```bash
git add docker-compose.yml .env.example
git commit -m "chore(infra): add postgres via docker-compose"
```

---

### Task 6: Prisma, Zod, Vitest e scripts do `package.json`

**Files:**
- Modify: `package.json` (scripts `typecheck`, `lint`, `test`)
- Create: `prisma/schema.prisma` (gerado por `prisma init`)

**Interfaces:**
- Consumes: `.env`/`DATABASE_URL` do Task 5; `package.json` do Task 4.
- Produces: comandos `pnpm typecheck`, `pnpm lint`, `pnpm test` usados
  pelo Task 7 (CI) e por qualquer sessão futura de tutoria antes do push
  (conforme `CLAUDE.md`, seção "Antes de dar push").

- [ ] **Step 1: Instalar as dependências**

```bash
pnpm add zod @prisma/client
pnpm add -D prisma vitest @vue/test-utils @nuxt/test-utils
```

- [ ] **Step 2: Inicializar o Prisma**

```bash
pnpm dlx prisma init --datasource-provider postgresql
```

Expected: cria `prisma/schema.prisma` com bloco `generator client` e
`datasource db` apontando para `env("DATABASE_URL")`. Como o `.env` já
existe (Task 5) com `DATABASE_URL` definido, o comando deve avisar que o
`.env` já existe e não vai sobrescrevê-lo (ou vai só confirmar que a
variável já está presente) — nesse caso não precisa de ação extra.

- [ ] **Step 3: Adicionar scripts ao `package.json`**

Editar o bloco `"scripts"` do `package.json` para incluir:

```json
{
  "scripts": {
    "typecheck": "nuxt typecheck",
    "lint": "eslint .",
    "test": "vitest run --passWithNoTests"
  }
}
```

(Mantenha os scripts `dev`/`build`/`generate`/`preview` que o nuxi init já
tiver criado — só adicione as três chaves acima ao objeto existente.)

O `--passWithNoTests` evita que o CI (Task 7) falhe agora, quando ainda
não existe nenhum arquivo de teste — sem isso o Vitest sai com erro
"No test files found".

- [ ] **Step 4: Verificar que os três comandos rodam**

```bash
pnpm typecheck
pnpm lint
pnpm test
```

Expected: os três comandos terminam com código de saída `0` (sem erro).
`pnpm test` deve imprimir algo como `No test files found, exiting with
code 0` — comportamento esperado do `--passWithNoTests`.

- [ ] **Step 5: Commit**

```bash
git add package.json pnpm-lock.yaml prisma/schema.prisma
git commit -m "chore(infra): install prisma, zod and vitest with script commands"
```

---

### Task 7: Pipeline de CI

**Files:**
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: scripts `lint`/`typecheck`/`test` do Task 6.
- Produces: pipeline que roda em todo push/PR — nenhuma task futura
  depende diretamente disso, é o passo final da sessão de scaffold.

- [ ] **Step 1: Criar o diretório e o workflow**

```bash
mkdir -p .github/workflows
```

Conteúdo de `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  push:
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v4
        with:
          version: latest

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Lint
        run: pnpm lint

      - name: Typecheck
        run: pnpm typecheck

      - name: Test
        run: pnpm test
```

- [ ] **Step 2: Verificar sintaxe do YAML**

```bash
grep -P '\t' .github/workflows/ci.yml
echo "exit code: $?"
```

Expected: `grep` não encontra nenhuma tab (YAML não aceita tabs para
indentação) — `exit code: 1` confirma ausência de tabs no arquivo.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "chore(infra): add ci pipeline"
```

---

## Verificação final

- [ ] `git log --oneline` mostra 7 commits, nenhum com trailer `Co-Authored-By`:

```bash
git log --format="%H %s" | while read hash subject; do
  git show -s --format="%b" "$hash" | grep -qi "co-authored-by" && echo "FALHOU: $hash"
done
echo "done"
```

Expected: só imprime `done`, nenhuma linha `FALHOU`.

- [ ] `pnpm dev`, `pnpm lint`, `pnpm typecheck`, `pnpm test` e `docker compose up -d` funcionam sem erro (já verificados em cada task, essa é a checagem de conjunto).
