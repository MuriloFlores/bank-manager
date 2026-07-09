# Migração para arquitetura DDD (Account/Transaction/User como entidades)

## Contexto

A Seção 4 da especificação (`docs/especificacao.md`) já foi implementada de
forma pragmática: `server/services/transactionService.ts` concentra
`calculateFee` (função pura) e `transferir` (transação atômica via
`prisma.$transaction` + `updateMany` condicional no `WHERE`, evitando lost
update sem lock explícito — ver Seção 4.1 da especificação). Essa versão
está testada (3 testes unitários de `calculateFee`) e commitada.

Antes de escrever os testes de concorrência da Seção 4.2, o usuário decidiu
reabrir a discussão de arquitetura que havia ficado em aberto na Sessão 2
(log: "revisitar depois que a Seção 4 estivesse fechada"). Motivação: o
usuário se identifica como fraco em frontend e quer que o backend seja o
diferencial técnico do projeto — especificamente, quer entidades de domínio
ricas e testáveis, no padrão DDD comum em empresas de médio porte pra cima,
em vez do padrão atual (Prisma como fonte direta do vocabulário de domínio,
sem camada de entidade).

Este documento cobre a re-arquitetura de `Account`/`Transaction`/`User` como
entidades de domínio, a introdução de repositórios, e a troca do mecanismo
de concorrência de "update condicional no `WHERE`" para **lock pessimista
explícito** (`SELECT ... FOR UPDATE`). Não muda nenhuma regra de negócio
visível (mesmo cálculo de taxa, mesmas condições de saldo insuficiente) —
é puramente uma mudança de como o código é organizado e como a concorrência
é garantida.

## Escopo

**Dentro:**
- `domain/Account.ts` — aggregate root: `debit()`/`credit()` com validação
  de saldo, lança erro de domínio se inválido.
- `domain/Transaction.ts` — entidade imutável, registro de transferência
  concluída.
- `domain/User.ts` — entidade com invariante própria (formato de e-mail).
- `domain/TransferMethod.ts` — Value Object: tipo de transferência + regra
  de cálculo de taxa (substitui o `FEE_RULES`/`calculateFee` soltos).
- `domain/errors.ts` — `InsufficientFundsError` (migrada de
  `server/services/errors.ts`).
- `repositories/AccountRepository.ts` (interface) +
  `repositories/PrismaAccountRepository.ts` (implementação): lock
  pessimista via `tx.$queryRaw` com `SELECT ... FOR UPDATE`.
- `repositories/TransactionRepository.ts` + implementação Prisma.
- `repositories/UserRepository.ts` + implementação Prisma.
- `use-cases/TransferMoney.ts`: orquestra ordenação determinística de lock
  (por `id`, menor primeiro — evita deadlock em transferências cruzadas
  simultâneas A→B e B→A), chama as entidades, persiste via repositórios.
- Testes de concorrência da Seção 4.2 (3 casos: depósitos concorrentes,
  depósito+saque concorrentes, dois saques disputando saldo) contra
  `TransferMoney.execute(...)` chamado direto (sem API HTTP ainda),
  usando `beforeEach`/`afterEach` com `crypto.randomUUID()` pra dados
  isolados por teste e limpeza na ordem `Account` → `User`.
- Testes unitários de `Account.debit()`/`.credit()` e
  `TransferMethod.calculateFee()` (sem banco).

**Fora (não faz parte desta mudança):**
- `server/api/transactions/**` (handler HTTP) — ainda não existe, fica
  pra depois desta refatoração, quando a Seção 4.2 estiver fechada.
- Autenticação/registro (use cases de `User` além da entidade em si).
- Qualquer nova coluna no schema Prisma — lock pessimista não precisa de
  coluna de versão (isso seria só pro caminho de lock otimista, descartado
  nesta decisão).
- `UnitOfWork` ou qualquer abstração que esconda o `tx` do Prisma da
  assinatura dos métodos de repositório — decisão explícita abaixo.

## Decisões

### Lock pessimista, não otimista
`AccountRepository.findByIdForUpdate(id, tx)` executa
`SELECT ... FOR UPDATE` via `tx.$queryRaw` (Prisma não expõe isso na API de
alto nível). A linha fica travada no Postgres da leitura até o commit da
transação — uma segunda transação que tente ler/escrever a mesma linha
espera. Isso substitui o `updateMany` condicional atual: como a linha já
está travada, `save()` vira um `UPDATE` simples, sem precisar repetir a
condição de saldo no `WHERE`.

**Por quê pessimista em vez de otimista:** decisão do usuário. Otimista
(coluna `version`, escrita condicionada a valor não ter mudado) evitaria
lock ativo mas exigiria decidir um comportamento de retry e mudaria a
semântica do erro observável pro chamador (conflito de concorrência vs.
saldo insuficiente). Pessimista mantém a mesma semântica de erro que já
existe hoje (`InsufficientFundsError` na leitura/validação).

### Ordem de lock determinística (evita deadlock)
`TransferMoney` sempre trava as duas contas na ordem do `id` (menor
primeiro), nunca na ordem origem/destino. Sem isso, duas transferências
cruzadas simultâneas (A→B e B→A) poderiam travar uma conta cada e ficar
esperando a outra indefinidamente.

### `tx` vazando na assinatura do repositório — aceito conscientemente
`findByIdForUpdate`/`save` recebem o cliente de transação do Prisma (`tx`)
como parâmetro, o que tecnicamente vaza um detalhe de infraestrutura pra
assinatura da interface do repositório. A alternativa mais pura seria um
`UnitOfWork` escondendo isso (`unitOfWork.run(async (repos) => {...})`).

**Decisão do usuário:** aceitar o vazamento pontual. Projeto pequeno o
suficiente pra não justificar a peça extra de infraestrutura. Registrado
aqui explicitamente para poder ser explicado (inclusive a alternativa mais
pura) se questionado depois — não é um descuido, é uma escolha de escopo.

### `calculateFee` vira Value Object (`TransferMethod`), não método de
### `Transaction`
Cogitado inicialmente como método estático de `Transaction`
(`Transaction.create(type, amount, ...)` calculando a taxa internamente).
Descartado: a regra de cálculo de taxa não depende de nenhum estado de
`Transaction` (só de `type`/`amountCents`), e amarrar essa regra à
identidade/imutabilidade de `Transaction` dificultaria evoluir a regra no
futuro (ex: taxa por faixa de valor) sem forçar a entidade a saber demais.
`TransferMethod` isola "quanto esse tipo de transferência custa" como
conceito próprio, sem identidade — dois `TransferMethod` com os mesmos
atributos são o mesmo valor.

### `User` como entidade desde já
Mesmo sem os use cases de autenticação implementados ainda, o usuário
escolheu desenhar `User` como entidade agora, pra manter o padrão DDD
consistente em todo o domínio existente, em vez de deixá-lo como tipo puro
do Prisma até a Seção de auth chegar.

## Testes

- **Unitário, sem banco:** `Account.debit()`/`.credit()` (casos de saldo
  suficiente/insuficiente) e `TransferMethod.calculateFee()` (mesma
  cobertura que os 3 testes atuais de `calculateFee`, só realocados).
- **Integração, Postgres real:** os 3 testes de concorrência da Seção 4.2,
  agora contra `TransferMoney.execute(...)`. Continuam precisando de banco
  real — é o comportamento do lock pessimista do Postgres que está sendo
  provado, não algo mockável.

## O que é descartado

- `server/services/transactionService.ts` e `server/services/errors.ts` na
  forma atual — lógica migra para `domain/` e `use-cases/`.
- `server/services/transactionService.test.ts` — reescrito como testes de
  `Account` e `TransferMethod` em `domain/`.

Nenhuma migration de schema é necessária para esta mudança.
