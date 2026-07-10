# Migração DDD (Account/Transaction/User como entidades) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: **NÃO** use
> `superpowers:subagent-driven-development` nem `superpowers:executing-plans`
> pra tarefas marcadas **[MODO TUTOR]** abaixo — essas tarefas contêm lógica
> de negócio e, por regra do `CLAUDE.md` deste repositório, só podem ser
> escritas pela pessoa usuária, com a IA em papel socrático (perguntas,
> esqueleto com TODOs, nunca a implementação pronta), mesmo em execução
> "autônoma". Tarefas marcadas **[ESTRUTURAL]** podem ser entregues com
> código completo normalmente. Ver `CLAUDE.md`, seção "Este projeto é,
> também, um exercício de aprendizado".

**Goal:** Migrar a lógica de transferência (hoje em
`server/services/transactionService.ts`) para uma arquitetura com entidades
de domínio ricas, repositórios com lock pessimista, e um use case
`TransferMoney` — conforme `docs/superpowers/specs/2026-07-09-ddd-refactor-design.md`.

**Architecture:** 4 camadas: `domain/` (entidades + Value Objects, sem
dependência de Prisma) → `repositories/` (interfaces + implementação
Prisma com `SELECT ... FOR UPDATE`) → `use-cases/` (orquestra lock
determinístico por id + chamadas às entidades) → futura `api/` (fora deste
plano). Nenhuma migration de schema é necessária.

**Tech Stack:** TypeScript, Prisma 7 (`@prisma/adapter-pg`), Vitest,
Postgres real (via `docker-compose.yml`) para os testes de integração.

## Global Constraints

- Dinheiro sempre em centavos inteiros (`amountCents`, `balanceCents`,
  `feeCents`) — nunca float. (Especificação, Seção 3.)
- `PIX` sem taxa, `TED` com 1,5% (`Math.round` no resultado — nunca
  fracionário). (Especificação, Seção 4.)
- Lock pessimista via `SELECT ... FOR UPDATE`, contas sempre travadas na
  ordem do `id` (menor primeiro), nunca na ordem origem/destino — evita
  deadlock em transferências cruzadas simultâneas. (Spec, "Decisões".)
- Repositórios recebem `tx` (cliente de transação Prisma) como parâmetro
  explícito — decisão aceita conscientemente, não é pra "corrigir" com
  `UnitOfWork`. (Spec, "Decisões".)
- `Fee` (`server/domain/value_objects/fee.ts`) é Value Object (sem identidade), não método de
  `Transaction`. (Spec, "Decisões".)
- Testes de concorrência exigem Postgres real rodando
  (`docker compose up -d`, ver `.env`/`.env.example`) — nunca mockar o
  Prisma nesses testes. **Pendência conhecida:** este ambiente ainda não
  tem `.env` criado (`DATABASE_URL` ausente) — resolver antes da Task 7.
- `vitest.config.ts` (alias `~`/`@` → `app/`) e `eslint` como
  devDependency direta (antes só transitivo via `@nuxt/eslint`, nunca
  hoisted pelo pnpm) foram adicionados durante a Task 2 — infraestrutura,
  entregues direto, sem modo tutor.
- **A partir da Task 3:** sem TDD estrito. A pessoa usuária continua
  escrevendo testes pra tudo em modo tutor, mas não precisa mais seguir a
  sequência "escreve teste → roda e confirma que falha → implementa →
  roda e confirma que passa" como passos separados — ela escreve teste e
  implementação juntos e entrega pra revisão. Decisão do usuário
  (2026-07-09): a cadência estava atrasando o trabalho.
- Antes de qualquer commit: `pnpm lint && pnpm typecheck && pnpm test`
  (CLAUDE.md, "Antes de dar push").

---

## File Structure

```
server/
  domain/
    errors.ts                    → InsufficientFundsError (movido)
  domain/value_objects/
    fee.ts                         → Value Object Fee(amountCents, type): calculateFee()
                                      + Fee.rateFor(type) estático (ENTREGUE — Task 2)
    fee.test.ts
    Account.ts                    → entidade: debit()/credit()
    Account.test.ts
    Transaction.ts                → entidade imutável
    Transaction.test.ts
    User.ts                       → entidade: invariante de e-mail
    User.test.ts
  repositories/
    AccountRepository.ts          → interface [ESTRUTURAL]
    TransactionRepository.ts      → interface [ESTRUTURAL]
    UserRepository.ts             → interface [ESTRUTURAL]
    PrismaAccountRepository.ts    → SELECT ... FOR UPDATE
    PrismaTransactionRepository.ts
    PrismaUserRepository.ts
  use-cases/
    TransferMoney.ts              → orquestração + lock ordering
    TransferMoney.concurrency.test.ts  → os 3 testes da Seção 4.2
  services/                       → REMOVIDO ao final (Task 10)
```

---

### Task 1: Mover `InsufficientFundsError` para `domain/errors.ts` **[ESTRUTURAL]**

Não é lógica nova — é o mesmo código já tutorado na Sessão 2, só mudando de
pasta pra refletir a nova arquitetura.

**Files:**
- Create: `server/domain/errors.ts`
- Delete (no final da Task 10): `server/services/errors.ts`

**Interfaces:**
- Produces: `InsufficientFundsError` (classe, `extends Error`, construtor
  opcional `message: string`), usada por `Account.debit()` (Task 3) e
  `TransferMoney` (Task 9).

- [ ] **Step 1: Criar o arquivo**

```ts
export class InsufficientFundsError extends Error {
  constructor(message = 'Saldo insuficiente') {
    super(message)
    this.name = 'InsufficientFundsError'
  }
}
```

- [ ] **Step 2: Rodar typecheck pra confirmar que não quebrou nada ainda**

Run: `pnpm typecheck`
Expected: passa (o arquivo antigo em `server/services/errors.ts` ainda
existe e ainda é usado por `transactionService.ts` até a Task 10 — os dois
convivem até lá).

- [ ] **Step 3: Commit**

```bash
git add server/domain/errors.ts
git commit -m "refactor(transactions): add domain/errors.ts (DDD migration)"
```

---

### Task 2: `TransferMethod` (Value Object) **[MODO TUTOR]** — ✅ CONCLUÍDA (2026-07-09)

> **Nota pós-execução:** o desenho abaixo previa `TransferMethod.for(type).calculateFee(amountCents)`.
> Na execução, a pessoa usuária optou por um design diferente: `Fee`
> (`server/domain/value_objects/fee.ts`), que recebe `amountCents` e `type`
> juntos no construtor (`new Fee(amountCents, type).calculateFee()`), mais
> um método estático `Fee.rateFor(type): number` pra consultar a regra sem
> precisar de um valor fictício. Funcionalmente equivalente — as Tasks 4, 8
> e 9 abaixo já foram atualizadas pra referenciar `Fee` em vez de
> `TransferMethod`. O esqueleto original fica como registro histórico da
> tutoria, não como algo a refazer.

Substitui o `FEE_RULES`/`calculateFee` soltos de
`transactionService.ts`. Não escreva a implementação pronta pra quem for
executar esta tarefa — apresente o esqueleto abaixo, faça a pergunta
indicada, e só avance depois que a pessoa usuária escrever o corpo.

**Files:**
- Create: `server/domain/TransferMethod.ts`
- Test: `server/domain/TransferMethod.test.ts`

**Interfaces:**
- Consumes: `TransactionType` de `~/generated/prisma/enums` (já existe,
  usado hoje em `transactionService.ts:2`).
- Produces: `TransferMethod` — precisa expor pelo menos
  `TransferMethod.for(type: TransactionType): TransferMethod` (ou
  construtor equivalente) e um método de instância
  `calculateFee(amountCents: number): number`. O use case `TransferMoney`
  (Task 9) e a entidade `Transaction` (Task 4) dependem exatamente dessa
  assinatura — não troque o nome do método sem atualizar as duas.

- [ ] **Step 1: Escrever os testes primeiro (TDD) — casos conhecidos, migrados dos 3 testes atuais de `calculateFee`**

```ts
import { describe, expect, it } from 'vitest'
import { TransferMethod } from './TransferMethod'

describe('TransferMethod', () => {
  it('não cobra taxa em transferências PIX', () => {
    expect(TransferMethod.for('PIX').calculateFee(1000)).toBe(0)
  })

  it('cobra 1.5% de taxa em transferências TED', () => {
    expect(TransferMethod.for('TED').calculateFee(1000)).toBe(15)
  })

  it('arredonda a taxa da TED para o centavo mais próximo', () => {
    expect(TransferMethod.for('TED').calculateFee(3333)).toBe(50)
  })
})
```

- [ ] **Step 2: Rodar os testes e confirmar que falham (arquivo ainda não existe)**

Run: `pnpm vitest run server/domain/TransferMethod.test.ts`
Expected: FAIL — `Cannot find module './TransferMethod'`

- [ ] **Step 3: [MODO TUTOR] Guiar a implementação — não escrever pronta**

Esqueleto a apresentar (a pessoa usuária preenche o TODO):

```ts
import type { TransactionType } from '~/generated/prisma/enums'

// TODO: mova o FEE_RULES de transactionService.ts pra cá (Record<TransactionType, { percentage: number }>)

export class TransferMethod {
  // TODO: construtor privado guardando o `type` e o `percentage` da regra

  static for(type: TransactionType): TransferMethod {
    // TODO: busca a regra em FEE_RULES e devolve um TransferMethod
  }

  calculateFee(amountCents: number): number {
    // TODO: mesma lógica de Math.round(amountCents * percentage) que já existe hoje
  }
}
```

Pergunta socrática a fazer antes de aceitar o código da pessoa: "por que
`for()` é `static` em vez de você instanciar `new TransferMethod(type)`
direto? O que isso esconde de quem chama?"

- [ ] **Step 4: Rodar os testes e confirmar que passam**

Run: `pnpm vitest run server/domain/TransferMethod.test.ts`
Expected: PASS (3 testes)

- [ ] **Step 5: Lint + typecheck + commit**

```bash
pnpm lint && pnpm typecheck
git add server/domain/TransferMethod.ts server/domain/TransferMethod.test.ts
git commit -m "feat(transactions): add TransferMethod value object"
```

---

### Task 3: `Account` (entidade, aggregate root) **[MODO TUTOR]** — ✅ CONCLUÍDA (2026-07-09)

> **Nota pós-execução:** arquivo real em
> `server/domain/entities/account.ts` (mesmo ajuste de pasta/caixa que
> `Transaction`/`User`). `balanceCents` é campo privado (`_balanceCents`)
> com `get balanceCents()`, não `readonly` público — precisa mutar via
> `debit()`/`credit()`, diferente de `Transaction` (imutável). `id` é
> `readonly` público simples.
>
> **Validação adicionada, não prevista no desenho original:**
> `debit()`/`credit()` lançam `InvalidAmountError` (novo em
> `server/domain/errors.ts`, Task 4) para `amountCents <= 0` — mesmo
> raciocínio da validação equivalente em `Transaction.create()`.

O coração da migração — é aqui que a regra de saldo suficiente migra do
`WHERE` do `updateMany` pra dentro da entidade.

**Files:**
- Create: `server/domain/entities/account.ts`
- Test: `server/domain/entities/account.test.ts`

**Interfaces:**
- Consumes: `InsufficientFundsError`, `InvalidAmountError` de `../errors`
  (Task 1/4).
- Produces: `Account` — construtor público `new Account({ id: string,
  balanceCents: number })`, getter `.balanceCents: number`, campo
  `.id: string` (readonly), métodos `.debit(amountCents: number): void` e
  `.credit(amountCents: number): void` (ambos validam `amountCents > 0`).
  `PrismaAccountRepository` (Task 7) e `TransferMoney` (Task 9) dependem
  dessa forma exata.

- [x] **Resultado real:**

`server/domain/entities/account.ts`:

```ts
import { InsufficientFundsError, InvalidAmountError } from '../errors'

interface AccountProps {
  id: string
  balanceCents: number
}

export class Account {
  readonly id: string
  private _balanceCents: number

  constructor(props: AccountProps) {
    this.id = props.id
    this._balanceCents = props.balanceCents
  }

  get balanceCents(): number {
    return this._balanceCents
  }

  debit(amountCents: number): void {
    if (amountCents <= 0) {
      throw new InvalidAmountError()
    }
    if (this._balanceCents < amountCents) {
      throw new InsufficientFundsError()
    }
    this._balanceCents -= amountCents
  }

  credit(amountCents: number): void {
    if (amountCents <= 0) {
      throw new InvalidAmountError()
    }
    this._balanceCents += amountCents
  }
}
```

`server/domain/entities/account.test.ts`: 6 casos (debita com saldo
suficiente, lança `InsufficientFundsError` sem saldo, saldo não muda
quando o débito falha, credita somando, `InvalidAmountError` pra débito
≤ 0, `InvalidAmountError` pra crédito ≤ 0) — todos passando.

Resposta à pergunta socrática original ("essa entidade sabe algo sobre
Prisma/transação de banco/outra Account?"): não — `Account` não importa
nada de `~/generated/prisma` nem de infraestrutura, só `../errors`. É por
isso que os testes acima rodam sem Postgres.

---

### Task 4: `Transaction` (entidade imutável) **[MODO TUTOR]** — ✅ CONCLUÍDA (2026-07-09)

> **Nota pós-execução:** arquivo real em
> `server/domain/entities/transaction.ts` (minúsculo, dentro de `entities/`
> — não `domain/Transaction.ts` como o desenho original previa; mesmo
> ajuste orgânico que já tinha acontecido com `Fee`/`User`).
>
> Divergências do desenho original, todas decididas com a pessoa usuária:
> - `Transaction.create()` usa **argumentos posicionais**
>   (`fromAccountId, toAccountId, type, amountCents`), não um objeto
>   `{ fromAccountId, toAccountId, amountCents, type }`. Todos os exemplos
>   abaixo (Tasks 8, 9, 10) foram atualizados pra essa forma.
> - Campos expostos como `readonly` **públicos** (`tx.feeCents` acessa
>   direto), não getters como no `User` — resolve a inconsistência entre
>   as duas entidades a favor do que os testes já assumiam.
> - `id`/`fromAccountId`/`toAccountId` são `string` simples, não o tipo
>   `UUID` do `node:crypto` (decisão registrada abaixo, ver "Decisões
>   pós-execução").
> - `createdAt` é `Date` de verdade (não `string`/`.toISOString()`).
> - **Validações adicionadas dentro de `create()`, não previstas no
>   desenho original:** `amountCents <= 0` lança `InvalidAmountError`;
>   `fromAccountId === toAccountId` lança `SameAccountTransferError`.
>   Ambas novas em `server/domain/errors.ts`, mesmo padrão de
>   `InsufficientFundsError` (uma classe por caso, `extends Error`).
> - **Gap conhecido, não resolvido:** sem `reconstitute()` — só serve pra
>   criar transação nova. Vai faltar quando o extrato/histórico for
>   implementado (fora do escopo desta seção).
>
> **Decisões pós-execução (não estavam no spec original):**
> - `UUID` do `node:crypto` só verifica formato em compile-time, não
>   valida em runtime — decisão: `string` simples nas entidades. Validação
>   de UUID de verdade (se algum dia for necessária) usa `z.string().uuid()`
>   do Zod, na borda da API, não dentro do domínio — mesma lógica de "valide
>   entrada não-confiável na borda" já registrada no spec (Sessão 2, DDD vs.
>   Clean Architecture).

**Files:**
- Create: `server/domain/entities/transaction.ts`
- Test: `server/domain/entities/transaction.test.ts`

**Interfaces:**
- Consumes: `Fee` (`server/domain/value_objects/fee.ts`, Task 2) — usa
  `new Fee(amountCents, type).calculateFee()` pra preencher `feeCents` na
  criação. `TransactionType` de `~/generated/prisma/enums`.
  `InvalidAmountError`/`SameAccountTransferError` de `../errors` (Task 1).
- Produces: `Transaction` com campos `readonly` públicos `id`,
  `fromAccountId`, `toAccountId`, `type`, `amountCents`, `feeCents`,
  `createdAt`, e um factory `Transaction.create(fromAccountId: string,
  toAccountId: string, type: TransactionType, amountCents: number):
  Transaction` (argumentos posicionais) que calcula `feeCents`
  internamente via `Fee` e valida `amountCents > 0` e
  `fromAccountId !== toAccountId`. `TransferMoney` (Task 9) e
  `PrismaTransactionRepository` (Task 8) dependem desse factory, dessa
  ordem de argumentos e desses nomes de campo.

- [x] **Resultado real (substitui Steps 1-5 originais):**

`server/domain/entities/transaction.ts`:

```ts
import type { TransactionType } from '~/generated/prisma/enums'
import { Fee } from '../value_objects/fee'
import { InvalidAmountError, SameAccountTransferError } from '../errors'

export class Transaction {
  readonly id: string
  readonly fromAccountId: string
  readonly toAccountId: string
  readonly type: TransactionType
  readonly amountCents: number
  readonly feeCents: number
  readonly createdAt: Date

  private constructor(
    id: string,
    fromAccountId: string,
    toAccountId: string,
    type: TransactionType,
    amountCents: number,
    feeCents: number,
    createdAt: Date,
  ) {
    this.id = id
    this.fromAccountId = fromAccountId
    this.toAccountId = toAccountId
    this.type = type
    this.amountCents = amountCents
    this.feeCents = feeCents
    this.createdAt = createdAt
  }

  static create(fromAccountId: string, toAccountId: string, type: TransactionType, amountCents: number): Transaction {
    if (amountCents <= 0) {
      throw new InvalidAmountError()
    }
    if (fromAccountId === toAccountId) {
      throw new SameAccountTransferError()
    }

    const id = crypto.randomUUID()
    const feeCents = new Fee(amountCents, type).calculateFee()
    const createdAt = new Date()

    return new Transaction(id, fromAccountId, toAccountId, type, amountCents, feeCents, createdAt)
  }
}
```

`server/domain/entities/transaction.test.ts`: 6 casos (PIX sem taxa, TED
com taxa, id/createdAt gerados, `InvalidAmountError` para valor ≤ 0,
`SameAccountTransferError` para `fromAccountId === toAccountId`) — todos
passando.

Commit: `wip(transactions): Transaction entity in progress, Account not
started` (`58b913f`) tem uma versão anterior, incompleta, desta entidade —
**superado** pelo commit desta sessão que inclui a versão acima.

Resposta à pergunta socrática original (id em memória vs. id do banco): a
entidade gera seu próprio `id` via `crypto.randomUUID()` em `create()` —
não espera o Postgres gerar. Consequência pra Task 8
(`PrismaTransactionRepository`): o repositório insere exatamente o `id`
que a entidade já tem, não deixa o banco gerar um novo.

---

### Task 5: `User` (entidade) **[MODO TUTOR]**

**Files:**
- Create: `server/domain/User.ts`
- Test: `server/domain/User.test.ts`

**Interfaces:**
- Produces: `User` com `id`, `name`, `email`, `passwordHash` (somente
  leitura) e validação de formato de e-mail no momento da criação/
  reconstituição. `PrismaUserRepository` (Task 8) depende dessa forma.

- [ ] **Step 1: Escrever os testes primeiro**

```ts
import { describe, expect, it } from 'vitest'
import { User } from './User'

describe('User', () => {
  it('cria um usuário com e-mail válido', () => {
    const user = new User({
      id: 'user-1',
      name: 'Ana',
      email: 'ana@example.com',
      passwordHash: 'hash',
    })
    expect(user.email).toBe('ana@example.com')
  })

  it('lança erro ao criar usuário com e-mail inválido', () => {
    expect(
      () =>
        new User({
          id: 'user-1',
          name: 'Ana',
          email: 'não-é-email',
          passwordHash: 'hash',
        }),
    ).toThrow()
  })
})
```

- [ ] **Step 2: Rodar os testes e confirmar que falham**

Run: `pnpm vitest run server/domain/User.test.ts`
Expected: FAIL — `Cannot find module './User'`

- [ ] **Step 3: [MODO TUTOR] Guiar a implementação**

Esqueleto a apresentar:

```ts
interface UserProps {
  id: string
  name: string
  email: string
  passwordHash: string
}

export class User {
  // TODO: campos somente-leitura

  constructor(props: UserProps) {
    // TODO: valide o formato do e-mail (regex simples é suficiente — não é
    // o foco desta entidade) antes de aceitar os dados
  }
}
```

Pergunta socrática: "por que essa validação de e-mail mora em `User` e não
em algum lugar que valida o *request* de registro (ex: schema Zod do
handler)? As duas coisas são a mesma responsabilidade, ou não?"

- [ ] **Step 4: Rodar os testes e confirmar que passam**

Run: `pnpm vitest run server/domain/User.test.ts`
Expected: PASS (2 testes)

- [ ] **Step 5: Lint + typecheck + commit**

```bash
pnpm lint && pnpm typecheck
git add server/domain/User.ts server/domain/User.test.ts
git commit -m "feat(auth): add User entity with email invariant"
```

---

### Task 6: Interfaces de repositório **[ESTRUTURAL]** — ✅ CONCLUÍDA (2026-07-09)

> **Nota pós-execução:** implementado exatamente como desenhado, só com os
> imports apontando pra `../domain/entities/{account,transaction,user}`
> (caixa baixa, dentro de `entities/`) em vez de `../domain/{Account,...}`.
> Arquivos reais: `server/repositories/{AccountRepository,
> TransactionRepository,UserRepository}.ts`.

Puramente estrutural — assinaturas de método, sem lógica nenhuma. Pode ser
entregue com código completo direto (equivalente a schema Prisma
estrutural, CLAUDE.md).

**Files:**
- Create: `server/repositories/AccountRepository.ts`
- Create: `server/repositories/TransactionRepository.ts`
- Create: `server/repositories/UserRepository.ts`

**Interfaces:**
- Consumes: `Account` (Task 3), `Transaction` (Task 4), `User` (Task 5).
- Produces: os 3 tipos de `tx` usados abaixo assumem o tipo do parâmetro de
  callback de `prisma.$transaction` — importe como
  `Prisma.TransactionClient` de `~/generated/prisma/client` (Prisma expõe
  esse tipo pra exatamente esse uso). `PrismaAccountRepository` (Task 7) e
  `TransferMoney` (Task 9) implementam/consomem essas interfaces.

- [ ] **Step 1: Criar `AccountRepository.ts`**

```ts
import type { Prisma } from '~/generated/prisma/client'
import type { Account } from '../domain/Account'

export interface AccountRepository {
  findByIdForUpdate(id: string, tx: Prisma.TransactionClient): Promise<Account>
  save(account: Account, tx: Prisma.TransactionClient): Promise<void>
}
```

- [ ] **Step 2: Criar `TransactionRepository.ts`**

```ts
import type { Prisma } from '~/generated/prisma/client'
import type { Transaction } from '../domain/Transaction'

export interface TransactionRepository {
  create(transaction: Transaction, tx: Prisma.TransactionClient): Promise<Transaction>
}
```

- [ ] **Step 3: Criar `UserRepository.ts`**

```ts
import type { Prisma } from '~/generated/prisma/client'
import type { User } from '../domain/User'

export interface UserRepository {
  create(user: User, tx?: Prisma.TransactionClient): Promise<User>
  findById(id: string): Promise<User | null>
}
```

- [ ] **Step 4: Typecheck**

Run: `pnpm typecheck`
Expected: passa — interfaces sem implementação ainda não são usadas em
lugar nenhum, então não quebram nada.

- [ ] **Step 5: Commit**

```bash
git add server/repositories/AccountRepository.ts server/repositories/TransactionRepository.ts server/repositories/UserRepository.ts
git commit -m "feat(transactions): add repository interfaces"
```

---

### Task 7: `PrismaAccountRepository` — lock pessimista **[MODO TUTOR]** — ✅ CONCLUÍDA (2026-07-09)

> **Nota pós-execução:** entregue em modo solução completa a pedido
> explícito do usuário (cansaço, válvula de escape do CLAUDE.md), junto
> com as Tasks 8-10. `Account` ganhou `userId`/`pixKey` (não previstos no
> desenho original da Task 3) — `findByIdForUpdate` reconstrói os 4 campos
> a partir do `SELECT ... FOR UPDATE`, não só `id`/`balanceCents`. Erro de
> "conta não encontrada" virou `AccountNotFoundError` (novo em
> `domain/errors.ts`), não estava no desenho original. Testado contra
> Postgres real, passando.

A peça tecnicamente mais delicada do plano: o `SELECT ... FOR UPDATE` via
raw query. Guie com cuidado extra aqui — é onde um erro é mais caro.

**Files:**
- Create: `server/repositories/PrismaAccountRepository.ts`
- Test: `server/repositories/PrismaAccountRepository.test.ts` (integração,
  Postgres real)

**Interfaces:**
- Consumes: `AccountRepository` (Task 6), `Account` (Task 3).
- Produces: `PrismaAccountRepository implements AccountRepository` —
  `TransferMoney` (Task 9) instancia isso (ou recebe via injeção simples,
  decidir com a pessoa usuária qual).

- [ ] **Step 1: Escrever o teste de integração primeiro**

Pré-requisito: Postgres rodando (`docker compose up -d`).

```ts
import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../utils/prisma'
import { PrismaAccountRepository } from './PrismaAccountRepository'

describe('PrismaAccountRepository', () => {
  let userId: string
  let accountId: string
  const repository = new PrismaAccountRepository()

  beforeEach(async () => {
    const email = `teste-${randomUUID()}@teste.com`
    const pixKey = `pix-${randomUUID()}`
    const user = await prisma.user.create({
      data: { name: 'Teste', email, passwordHash: 'hash' },
    })
    userId = user.id
    const account = await prisma.account.create({
      data: { userId, pixKey, balanceCents: 1000 },
    })
    accountId = account.id
  })

  afterEach(async () => {
    await prisma.account.delete({ where: { id: accountId } })
    await prisma.user.delete({ where: { id: userId } })
  })

  it('encontra a conta pelo id dentro de uma transação', async () => {
    const account = await prisma.$transaction(async (tx) => {
      return repository.findByIdForUpdate(accountId, tx)
    })
    expect(account.id).toBe(accountId)
    expect(account.balanceCents).toBe(1000)
  })

  it('persiste o saldo alterado após save()', async () => {
    await prisma.$transaction(async (tx) => {
      const account = await repository.findByIdForUpdate(accountId, tx)
      account.credit(500)
      await repository.save(account, tx)
    })
    const updated = await prisma.account.findUniqueOrThrow({ where: { id: accountId } })
    expect(updated.balanceCents).toBe(1500)
  })
})
```

- [ ] **Step 2: Rodar e confirmar que falha**

Run: `pnpm vitest run server/repositories/PrismaAccountRepository.test.ts`
Expected: FAIL — `Cannot find module './PrismaAccountRepository'`

- [ ] **Step 3: [MODO TUTOR] Guiar a implementação**

Esqueleto a apresentar:

```ts
import type { Prisma } from '~/generated/prisma/client'
import { Account } from '../domain/Account'
import type { AccountRepository } from './AccountRepository'

export class PrismaAccountRepository implements AccountRepository {
  async findByIdForUpdate(id: string, tx: Prisma.TransactionClient): Promise<Account> {
    // TODO: tx.$queryRaw`SELECT id, "balanceCents" FROM accounts WHERE id = ${id}::uuid FOR UPDATE`
    // repare: $queryRaw com template tag já faz parametrização segura — não
    // concatene `id` como string manualmente (SQL injection).
    // TODO: o resultado de $queryRaw é um array de linhas — pegue a
    // primeira, e lance erro se não existir nenhuma (conta não encontrada)
    // TODO: reconstrua e devolva um `new Account({ id: ..., balanceCents: ... })`
  }

  async save(account: Account, tx: Prisma.TransactionClient): Promise<void> {
    // TODO: tx.account.update({ where: { id: account.id }, data: { balanceCents: account.balanceCents } })
    // repare: SEM condição de saldo no where — a linha já está travada
    // desde o findByIdForUpdate, então um UPDATE simples é seguro aqui.
  }
}
```

Perguntas socráticas, nesta ordem:
1. "Por que esse `SELECT ... FOR UPDATE` precisa rodar *dentro* do mesmo
   `tx` que depois vai fazer o `save()`? O que acontece se você abrir uma
   transação nova pro `save`?"
2. "Se dois requests chamarem `findByIdForUpdate` pra contas **diferentes**
   ao mesmo tempo, eles se bloqueiam um ao outro? E se forem a **mesma**
   conta?"

- [ ] **Step 4: Rodar e confirmar que passa**

Run: `pnpm vitest run server/repositories/PrismaAccountRepository.test.ts`
Expected: PASS (2 testes)

- [ ] **Step 5: Lint + typecheck + commit**

```bash
pnpm lint && pnpm typecheck
git add server/repositories/PrismaAccountRepository.ts server/repositories/PrismaAccountRepository.test.ts
git commit -m "feat(transactions): add PrismaAccountRepository with pessimistic lock"
```

---

### Task 8: `PrismaTransactionRepository` e `PrismaUserRepository` **[MODO TUTOR]** — ✅ CONCLUÍDA (2026-07-09)

> **Nota pós-execução:** entregue em modo solução completa (mesmo pedido
> da Task 7). `PrismaTransactionRepository.create()` insere exatamente o
> `id` que a entidade já gerou (resposta à pergunta em aberto da Task 4) —
> não deixa o Postgres gerar um novo nem reconstrói a partir da linha
> gravada, só retorna a mesma instância recebida. Testado contra Postgres
> real, passando.

Mais simples que a Task 7 — sem lock, só `create`/`findById`. Ainda assim
modo tutor por regra do CLAUDE.md (é persistência de dado de domínio), mas
o esqueleto aqui pode ser mais enxuto.

**Files:**
- Create: `server/repositories/PrismaTransactionRepository.ts`
- Create: `server/repositories/PrismaUserRepository.ts`
- Test: `server/repositories/PrismaTransactionRepository.test.ts`
- Test: `server/repositories/PrismaUserRepository.test.ts`

**Interfaces:**
- Consumes: `TransactionRepository`/`UserRepository` (Task 6),
  `Transaction` (Task 4), `User` (Task 5).
- Produces: implementações usadas por `TransferMoney` (Task 9).

- [ ] **Step 1: Teste de `PrismaTransactionRepository`**

```ts
import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../utils/prisma'
import { Transaction } from '../domain/Transaction'
import { PrismaTransactionRepository } from './PrismaTransactionRepository'

describe('PrismaTransactionRepository', () => {
  let fromAccountId: string
  let toAccountId: string
  let userIds: string[]
  const repository = new PrismaTransactionRepository()

  beforeEach(async () => {
    userIds = []
    const ids: string[] = []
    for (const _ of [1, 2]) {
      const user = await prisma.user.create({
        data: { name: 'Teste', email: `t-${randomUUID()}@teste.com`, passwordHash: 'hash' },
      })
      userIds.push(user.id)
      const account = await prisma.account.create({
        data: { userId: user.id, pixKey: `pix-${randomUUID()}`, balanceCents: 1000 },
      })
      ids.push(account.id)
    }
    ;[fromAccountId, toAccountId] = ids
  })

  afterEach(async () => {
    await prisma.transaction.deleteMany({ where: { fromAccountId } })
    await prisma.account.deleteMany({ where: { id: { in: [fromAccountId, toAccountId] } } })
    await prisma.user.deleteMany({ where: { id: { in: userIds } } })
  })

  it('persiste uma transação e a retorna com o id definitivo do banco', async () => {
    const transaction = Transaction.create(fromAccountId, toAccountId, 'PIX', 1000)
    const saved = await prisma.$transaction((tx) => repository.create(transaction, tx))
    const found = await prisma.transaction.findUniqueOrThrow({ where: { id: saved.id } })
    expect(found.amountCents).toBe(1000)
  })
})
```

- [ ] **Step 2: Rodar e confirmar que falha**

Run: `pnpm vitest run server/repositories/PrismaTransactionRepository.test.ts`
Expected: FAIL — módulo não existe

- [ ] **Step 3: [MODO TUTOR] Esqueleto de `PrismaTransactionRepository`**

```ts
import type { Prisma } from '~/generated/prisma/client'
import { Transaction } from '../domain/Transaction'
import type { TransactionRepository } from './TransactionRepository'

export class PrismaTransactionRepository implements TransactionRepository {
  async create(transaction: Transaction, tx: Prisma.TransactionClient): Promise<Transaction> {
    // TODO: tx.transaction.create({ data: { fromAccountId: transaction.fromAccountId, ... } })
    // TODO: responda à pergunta da Task 4 aqui: o `id` que você grava é o
    // que a entidade já tinha, ou você deixa o Postgres gerar e devolve
    // uma Transaction reconstruída com o id do banco?
  }
}
```

- [ ] **Step 4: Teste de `PrismaUserRepository`**

```ts
import { randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { prisma } from '../utils/prisma'
import { User } from '../domain/User'
import { PrismaUserRepository } from './PrismaUserRepository'

describe('PrismaUserRepository', () => {
  let createdId: string | undefined
  const repository = new PrismaUserRepository()

  afterEach(async () => {
    if (createdId) await prisma.user.delete({ where: { id: createdId } })
    createdId = undefined
  })

  it('cria e depois encontra o usuário pelo id', async () => {
    const user = new User({
      id: randomUUID(),
      name: 'Ana',
      email: `ana-${randomUUID()}@teste.com`,
      passwordHash: 'hash',
    })
    const saved = await repository.create(user)
    createdId = saved.id
    const found = await repository.findById(saved.id)
    expect(found?.email).toBe(user.email)
  })

  it('retorna null quando o usuário não existe', async () => {
    const found = await repository.findById(randomUUID())
    expect(found).toBeNull()
  })
})
```

- [ ] **Step 5: Rodar e confirmar que falha**

Run: `pnpm vitest run server/repositories/PrismaUserRepository.test.ts`
Expected: FAIL — módulo não existe

- [ ] **Step 6: [MODO TUTOR] Esqueleto de `PrismaUserRepository`**

```ts
import type { Prisma } from '~/generated/prisma/client'
import { User } from '../domain/User'
import type { UserRepository } from './UserRepository'

export class PrismaUserRepository implements UserRepository {
  async create(user: User, tx?: Prisma.TransactionClient): Promise<User> {
    // TODO: (tx ?? prisma).user.create({ data: { ... } })
  }

  async findById(id: string): Promise<User | null> {
    // TODO: prisma.user.findUnique — cuidado: findUnique devolve `null` OU
    // o registro; sua entidade User precisa ser reconstruída só quando
    // existir
  }
}
```

- [ ] **Step 7: Rodar os dois testes e confirmar que passam**

Run: `pnpm vitest run server/repositories/PrismaTransactionRepository.test.ts server/repositories/PrismaUserRepository.test.ts`
Expected: PASS (3 testes no total)

- [ ] **Step 8: Lint + typecheck + commit**

```bash
pnpm lint && pnpm typecheck
git add server/repositories/PrismaTransactionRepository.ts server/repositories/PrismaTransactionRepository.test.ts server/repositories/PrismaUserRepository.ts server/repositories/PrismaUserRepository.test.ts
git commit -m "feat(transactions): add PrismaTransactionRepository and PrismaUserRepository"
```

---

### Task 9: `TransferMoney` (use case) **[MODO TUTOR]** — ✅ CONCLUÍDA (2026-07-09)

> **Nota pós-execução:** entregue em modo solução completa (mesmo pedido
> das Tasks 7-8). Resposta às 2 perguntas socráticas originais: (1) ordem
> de lock guardada em `firstLockId`/`secondLockId`, separada de
> `fromAccount`/`toAccount` (identificados depois de carregar, comparando
> `.id`) — não se confundem porque nunca dividem a mesma variável; (2) o
> `InsufficientFundsError` de `debit()` rejeita a Promise do callback do
> `$transaction`, que reverte tudo sozinho — nenhum `try/catch` extra
> precisou ser escrito. `Transaction.create()` é chamado **antes** de
> abrir o lock (calcula `feeCents`, necessário pra saber quanto debitar).
> Bug encontrado no teste de caminho feliz do próprio plano (não na
> implementação): o caso de taxa TED esperava saldo final negativo
> (`1000 - 1000 - 15`) — corrigido pra partir de saldo 2000. Testado
> contra Postgres real, passando (3 testes: PIX, TED com taxa,
> `InsufficientFundsError` sem alterar saldo).

A peça central — ordena o lock por id, chama as entidades, persiste. Esta
é a tarefa mais sensível do plano inteiro; não pule as perguntas
socráticas mesmo que a pessoa usuária peça pra ir rápido (exceto se
invocar explicitamente "modo solução completa", conforme a válvula de
escape do CLAUDE.md — mesmo assim, volte ao modo tutor na tarefa seguinte).

**Files:**
- Create: `server/use-cases/TransferMoney.ts`
- Test: `server/use-cases/TransferMoney.test.ts` (caminho feliz + saldo
  insuficiente — testes de integração simples, não os de concorrência
  ainda, isso é a Task 10)

**Interfaces:**
- Consumes: `AccountRepository`, `TransactionRepository` (Task 6/7/8),
  `Transaction.create` (Task 4), `InsufficientFundsError` (Task 1).
- Produces: `TransferMoney` com `execute(fromAccountId: string,
  toAccountId: string, amountCents: number, type: TransactionType):
  Promise<Transaction>`. Assinatura igual à `transferir()` atual
  (`server/services/transactionService.ts:15-20`), pra facilitar
  comparação. A Task 10 (testes de concorrência) chama exatamente esse
  `execute`.

- [ ] **Step 1: Escrever os testes de caminho feliz e saldo insuficiente primeiro**

```ts
import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../utils/prisma'
import { InsufficientFundsError } from '../domain/errors'
import { PrismaAccountRepository } from '../repositories/PrismaAccountRepository'
import { PrismaTransactionRepository } from '../repositories/PrismaTransactionRepository'
import { TransferMoney } from './TransferMoney'

describe('TransferMoney', () => {
  let fromAccountId: string
  let toAccountId: string
  let userIds: string[]
  const transferMoney = new TransferMoney(
    new PrismaAccountRepository(),
    new PrismaTransactionRepository(),
  )

  beforeEach(async () => {
    userIds = []
    const ids: string[] = []
    for (const balance of [1000, 0]) {
      const user = await prisma.user.create({
        data: { name: 'Teste', email: `t-${randomUUID()}@teste.com`, passwordHash: 'hash' },
      })
      userIds.push(user.id)
      const account = await prisma.account.create({
        data: { userId: user.id, pixKey: `pix-${randomUUID()}`, balanceCents: balance },
      })
      ids.push(account.id)
    }
    ;[fromAccountId, toAccountId] = ids
  })

  afterEach(async () => {
    await prisma.transaction.deleteMany({ where: { fromAccountId } })
    await prisma.account.deleteMany({ where: { id: { in: [fromAccountId, toAccountId] } } })
    await prisma.user.deleteMany({ where: { id: { in: userIds } } })
  })

  it('transfere PIX debitando origem e creditando destino', async () => {
    await transferMoney.execute(fromAccountId, toAccountId, 300, 'PIX')
    const from = await prisma.account.findUniqueOrThrow({ where: { id: fromAccountId } })
    const to = await prisma.account.findUniqueOrThrow({ where: { id: toAccountId } })
    expect(from.balanceCents).toBe(700)
    expect(to.balanceCents).toBe(300)
  })

  it('cobra a taxa de TED debitando valor + taxa da origem', async () => {
    await transferMoney.execute(fromAccountId, toAccountId, 1000, 'TED')
    const from = await prisma.account.findUniqueOrThrow({ where: { id: fromAccountId } })
    expect(from.balanceCents).toBe(1000 - 1000 - 15)
  })

  it('lança InsufficientFundsError e não altera nenhum saldo', async () => {
    await expect(transferMoney.execute(fromAccountId, toAccountId, 5000, 'PIX')).rejects.toThrow(
      InsufficientFundsError,
    )
    const from = await prisma.account.findUniqueOrThrow({ where: { id: fromAccountId } })
    const to = await prisma.account.findUniqueOrThrow({ where: { id: toAccountId } })
    expect(from.balanceCents).toBe(1000)
    expect(to.balanceCents).toBe(0)
  })
})
```

- [ ] **Step 2: Rodar e confirmar que falha**

Run: `pnpm vitest run server/use-cases/TransferMoney.test.ts`
Expected: FAIL — módulo não existe

- [ ] **Step 3: [MODO TUTOR] Guiar a implementação**

Esqueleto a apresentar:

```ts
import { prisma } from '../utils/prisma'
import type { TransactionType } from '~/generated/prisma/enums'
import { Transaction } from '../domain/Transaction'
import type { AccountRepository } from '../repositories/AccountRepository'
import type { TransactionRepository } from '../repositories/TransactionRepository'

export class TransferMoney {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly transactionRepository: TransactionRepository,
  ) {}

  async execute(
    fromAccountId: string,
    toAccountId: string,
    amountCents: number,
    type: TransactionType,
  ): Promise<Transaction> {
    // TODO: calcule a taxa (você já tem Fee pra isso, ou deixe
    // o Transaction.create calcular sozinho — decida com base no que fez
    // na Task 4)

    // TODO: ordene fromAccountId/toAccountId por valor (menor primeiro) —
    // guarde essa ordem numa variável separada da ordem origem/destino,
    // são conceitos diferentes e não podem se confundir no código

    return prisma.$transaction(async (tx) => {
      // TODO: findByIdForUpdate as DUAS contas, na ordem do id (não
      // origem/destino)

      // TODO: identifique, entre as duas contas carregadas, qual é a de
      // origem e qual é a de destino (elas foram carregadas na ordem do
      // id, não necessariamente na ordem origem/destino)

      // TODO: chame .debit() na origem — deixa o erro de saldo
      // insuficiente propagar, não precisa capturar aqui

      // TODO: chame .credit() no destino

      // TODO: save() as duas contas via accountRepository

      // TODO: Transaction.create(...) e transactionRepository.create(...)

      // TODO: retorne a Transaction criada
    })
  }
}
```

Perguntas socráticas, nesta ordem:
1. "Você ordenou os ids pra saber a ordem de **lock**. Mas o `debit()`
   precisa acontecer na conta de **origem**, não na conta de menor id.
   Como você guarda as duas informações (ordem de lock vs. papel
   origem/destino) sem se confundir no meio do código?"
2. "Se `debit()` lançar `InsufficientFundsError` depois que você já
   travou as duas contas mas antes de `credit()`, o que acontece com o
   lock da conta de destino? Ele precisa de tratamento especial, ou o
   `prisma.$transaction` já resolve isso sozinho quando a Promise
   rejeita?"

- [ ] **Step 4: Rodar e confirmar que passa**

Run: `pnpm vitest run server/use-cases/TransferMoney.test.ts`
Expected: PASS (3 testes)

- [ ] **Step 5: Lint + typecheck + commit**

```bash
pnpm lint && pnpm typecheck
git add server/use-cases/TransferMoney.ts server/use-cases/TransferMoney.test.ts
git commit -m "feat(transactions): add TransferMoney use case with deterministic lock ordering"
```

---

### Task 10: Testes de concorrência — Seção 4.2 da especificação **[MODO TUTOR]** — ✅ CONCLUÍDA (2026-07-09)

> **Nota pós-execução:** entregue em modo solução completa (mesmo pedido
> das Tasks 7-9) — a Seção 4.2 está **fechada**, os 3 testes passam contra
> o Postgres real do docker-compose, provando que o lock pessimista
> (`SELECT ... FOR UPDATE`) resolve lost update sem precisar reler saldo
> em JS. "Depósito"/"saque" foram modelados como transferências entre uma
> conta `source` e uma conta `dest` (não existe operação de depósito/saque
> isolada — só `TransferMoney.execute`), com `source` pré-financiada o
> suficiente pra cobrir os débitos de cada teste. O 4º caso sugerido na
> pergunta socrática original (provar a ordenação de lock entre duas
> contas diferentes, deadlock cruzado) **não foi escrito** — fica pra
> quando a API existir, como a pergunta já antecipava.
>
> Infra resolvida no caminho, sem modo tutor: `vitest.config.ts` não
> carregava `.env` (`DATABASE_URL` nunca chegava no `process.env` fora do
> contexto do Nuxt) — corrigido com `import 'dotenv/config'`. Isso também
> destravou a pendência conhecida da Sessão 3 que bloqueava toda a Task 7
> em diante.

Os 3 testes que motivaram a sessão inteira. Contra `TransferMoney.execute`
direto (decisão já tomada nesta sessão: sem API HTTP ainda).

**Files:**
- Create: `server/use-cases/TransferMoney.concurrency.test.ts`

**Interfaces:**
- Consumes: `TransferMoney` (Task 9), `PrismaAccountRepository`,
  `PrismaTransactionRepository` (Task 7/8).

- [ ] **Step 1: [MODO TUTOR] — apresentar a estrutura, guiar caso a caso**

Não escreva os 3 testes prontos. Apresente o `beforeEach`/`afterEach`
(reaproveitando o padrão já decidido nesta sessão: `crypto.randomUUID()`
pra pixKey/email únicos, saldo inicial 0, cada teste credita o que
precisar antes de disparar a concorrência, limpeza `Account` → `User`) e
peça pra pessoa usuária escrever os 3 `it`s um de cada vez, com base na
especificação (`docs/especificacao.md`, Seção 4.2, que já descreve os 3
casos e o pseudocódigo do teste 3):

```ts
import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../utils/prisma'
import { PrismaAccountRepository } from '../repositories/PrismaAccountRepository'
import { PrismaTransactionRepository } from '../repositories/PrismaTransactionRepository'
import { TransferMoney } from './TransferMoney'

describe('TransferMoney — concorrência', () => {
  let sourceUserId: string
  let sourceAccountId: string
  let destUserId: string
  let destAccountId: string
  const transferMoney = new TransferMoney(
    new PrismaAccountRepository(),
    new PrismaTransactionRepository(),
  )

  beforeEach(async () => {
    // TODO: crie 2 contas (origem e destino) com saldo 0, pixKey/email via
    // randomUUID() — guarde os 4 ids nas variáveis acima
  })

  afterEach(async () => {
    // TODO: limpe Transaction (where fromAccountId), depois Account,
    // depois User — nessa ordem
  })

  it('soma corretamente 10 depósitos de R$10 concorrentes', async () => {
    // TODO: credite sourceAccount com saldo suficiente pra 10 transferências de 1000
    // TODO: Promise.all com 10 chamadas de transferMoney.execute(sourceAccountId, destAccountId, 1000, 'PIX')
    // TODO: busque destAccount no banco, espere balanceCents === 10000
  })

  it('resolve corretamente 1 saque e 5 depósitos concorrentes', async () => {
    // TODO: ver Seção 4.2 da especificação — saldo final = inicial + depósitos - saque
  })

  it('permite só um de dois saques concorrentes que excedem o saldo', async () => {
    // TODO: ver o pseudocódigo do teste 3 na Seção 4.2 — Promise.all com 2
    // chamadas, uma deve resolver e outra deve rejeitar com
    // InsufficientFundsError; saldo final nunca negativo
  })
})
```

Pergunta socrática antes de aceitar o teste 3 como concluído: "no seu
teste, os dois saques disparam contra a **mesma** conta de origem — então
a ordenação por id do lock (Task 9) nem entra em jogo aqui, certo? Em que
teste você provaria especificamente a ordenação por id, e vale a pena
escrever esse 4º caso agora ou fica pra quando a API existir?" (resposta
aceitável: fica pra depois, não é a Seção 4.2 explicitamente — só
verifique que a pessoa entende a diferença entre "lost update numa conta
só" e "deadlock entre duas contas".)

- [ ] **Step 2: Rodar os 3 testes e confirmar que passam**

Run: `pnpm vitest run server/use-cases/TransferMoney.concurrency.test.ts`
Expected: PASS (3 testes) — pode ser mais lento que os outros (testes
reais contra Postgres, sem mock)

- [ ] **Step 3: Lint + typecheck + commit**

```bash
pnpm lint && pnpm typecheck
git add server/use-cases/TransferMoney.concurrency.test.ts
git commit -m "test(transactions): add concurrency tests for TransferMoney (spec section 4.2)"
```

---

### Task 11: Remover código antigo e verificação final **[ESTRUTURAL]**

Mecânico — o código antigo já foi inteiramente substituído pelas tarefas
anteriores.

**Files:**
- Delete: `server/services/transactionService.ts`
- Delete: `server/services/transactionService.test.ts`
- Delete: `server/services/errors.ts`

- [ ] **Step 1: Confirmar que nada mais importa desses arquivos**

Run: `grep -rn "services/transactionService\|services/errors" server/ app/ 2>/dev/null`
Expected: nenhum resultado (se aparecer algo, pare e resolva antes de
deletar)

- [ ] **Step 2: Remover os arquivos**

```bash
git rm server/services/transactionService.ts server/services/transactionService.test.ts server/services/errors.ts
```

- [ ] **Step 3: Rodar a suíte completa**

Run: `pnpm lint && pnpm typecheck && pnpm test`
Expected: tudo passa — nenhuma referência quebrada ao código removido

- [ ] **Step 4: Commit**

```bash
git commit -m "refactor(transactions): remove legacy transactionService (superseded by domain/use-cases)"
```

- [ ] **Step 5: Atualizar `docs/tutor-log.md`**

Adicionar uma entrada nova (não editar as existentes) registrando: sessão
de re-arquitetura DDD, motivação (usuário quer backend como diferencial
técnico), decisões principais (lock pessimista + ordenação por id,
`Fee` como Value Object, `tx` vazando conscientemente nos
repositórios, `User` como entidade desde já), e que a Seção 4.2 da
especificação foi fechada nesta sessão — sinalizar isso como "um dia"
completo, conforme o CLAUDE.md pede.

---

## Self-Review

**Cobertura do spec:** todas as seções do spec
(`2026-07-09-ddd-refactor-design.md`) têm task correspondente —
`domain/` (Tasks 1-5), `repositories/` + lock pessimista (Tasks 6-8),
`use-cases/TransferMoney` + ordenação de lock (Task 9), testes de
concorrência da Seção 4.2 (Task 10), remoção do código legado (Task 11).
Nenhuma migration de schema é necessária, e nenhuma task cria uma —
consistente com o spec.

**Placeholders:** os únicos "TODO" no plano estão *dentro* dos blocos de
código marcados **[MODO TUTOR]**, que são esqueletos intencionais (mesmo
padrão do `CLAUDE.md`) — não são lacunas do plano em si. Todo o resto
(testes, interfaces, comandos, mensagens de commit) está completo.

**Consistência de tipos:** `TransferMoney.execute(fromAccountId: string,
toAccountId: string, amountCents: number, type: TransactionType):
Promise<Transaction>` é usado de forma idêntica nas Tasks 9 e 10.
`AccountRepository.findByIdForUpdate(id, tx)`/`.save(account, tx)`
definidos na Task 6 são exatamente os métodos implementados na Task 7 e
chamados na Task 9. `Transaction.create(fromAccountId, toAccountId, type, amountCents)`
(argumentos posicionais, atualizado pós-execução da Task 4) é usado com a
mesma ordem e os mesmos nomes de campo nas Tasks 8, 9 e 10.
