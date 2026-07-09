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

---

## 2026-07-09 — Sessão 1: Modelo de dados (Seção 3 da especificação)

**Fase:** Modo tutor ativo — primeira sessão de fato.

**Conceitos cobertos:**
- Design dos 3 models (`User`, `Account`, `Transaction`) a partir da
  especificação; usuário propôs soft delete (`deletedAt`) em `User`/`Account`,
  levado a reconsiderar cruzando com a Seção 1 (escopo rígido) e o efeito de
  soft-delete numa conta com extrato/saldo — decidiu adiar, sem soft delete
  por enquanto.
- Relações múltiplas entre os mesmos dois models (`fromAccountId`/
  `toAccountId` → `Account`) exigem `@relation("nome")` nomeado no Prisma,
  senão o schema fica ambíguo.
- `enum TransactionType { PIX, TED }` em vez de `String` solto — decisão do
  usuário, "padrão mais profissional".
- IDs trocados de `cuid()` (string) para UUID nativo do Postgres
  (`@default(uuid()) @db.Uuid`) — e a distinção entre "Prisma gera o UUID
  no client" vs "Postgres gera via `gen_random_uuid()`" (ficou com a
  primeira opção; a segunda foi só mencionada como alternativa).
- Por que `balanceCents` tem `@default(0)` mas `amountCents` não pode ter
  default nenhum: usuário travou na primeira tentativa (confundiu "default
  seguro" com "null"), levado a perceber que 0 é um valor real e correto
  pra uma conta nova, enquanto nenhum valor de `amountCents` é seguro como
  default — um default aí esconderia silenciosamente um bug de "esqueci de
  passar o valor" como uma transação de R$0,00 válida no banco.
- `feeCents @default(0)`: default seguro porque 0 é o valor correto pro
  caso PIX, não porque o campo "precisa" de um valor ao nascer — o serviço
  sempre vai calcular e passar explicitamente, o default é rede de
  segurança, não fonte de verdade.
- `prisma migrate dev --name init` rodado com sucesso contra o Postgres do
  docker-compose (Task 5). Usuário respondeu corretamente por que existe a
  tabela `_prisma_migrations` (idempotência/histórico); reforcei o detalhe
  do checksum por migration (detecta edição manual de migration já
  aplicada, não só "lembra o que rodou").

**Dicas já dadas:** apontei a doc do Prisma sobre relações múltiplas entre
dois models (multiple relation fields between two models) — não repetir do
zero se o assunto voltar.

**Pendências / próximo passo sugerido:** Seção 4 da especificação —
"a parte que mais importa": `calcularTaxa` (função pura) e `transferir`
(transação atômica com `updateMany` condicional pra evitar lost update).
Essa é a peça mais sensível do projeto todo; entrar em modo tutor com
esqueleto + TODOs, não código pronto, mesmo que peçam.

**Estado técnico:** `prisma/schema.prisma` com os 3 models + enum,
migration `20260709003151_init` aplicada no Postgres local (tabelas
`users`, `accounts`, `transactions` confirmadas via `\dt`). Nada disso foi
commitado ainda nesta sessão.

---

## 2026-07-09 — Sessão 2: `calculateFee` e `transferir` (Seção 4 da especificação)

**Fase:** Modo tutor ativo.

**Conceitos cobertos:**
- `calculateFee(type, amountCents)` implementada pelo usuário como função
  pura: `Record<TransactionType, {percentage}>` como tabela de regras
  (evita `if/else`), `Math.round` no resultado final — discussão sobre por
  que a matemática interna é inevitavelmente fracionária (taxa de 1,5%),
  mas o valor de retorno nunca pode ser fracionário.
- Discussão de arquitetura: classe vs. função para `calculateFee` (usuário
  vem de Go/structs). Levado a perceber que a função não tem estado — quem
  tem estado de verdade é o saldo da conta, e esse estado mora no Postgres
  (via Prisma), não em memória de processo. Concluiu sozinho que num
  ambiente com múltiplos processos/requests, estado em memória não
  sobrevive entre requisições.
- Discussão mais ampla de Clean Architecture / DDD (entity → use case →
  handler → banco) vs. a abordagem pragmática desse projeto (Prisma como
  fonte do vocabulário de domínio, ex: `TransactionType` importado direto
  do client gerado). Optamos por não introduzir camada de repositório
  agora — revisitar depois que a Seção 4 estiver fechada.
- `InsufficientFundsError` (classe estendendo `Error`) — usuário pediu
  "modo solução completa" pra essa peça específica pra entender a sintaxe
  de classes de erro em TS/JS (voltamos ao modo tutor na peça seguinte,
  conforme a válvula de escape do `CLAUDE.md`).
- Teste de `calculateFee` no Vitest: usuário escreveu inicialmente
  `expect(150)` solto, sem `.toBe()` nem capturar o retorno da função —
  teste sempre verde, mesmo com a implementação quebrada de propósito
  (confirmado por experimento do próprio usuário). Corrigido para
  `expect(calculateFee(...)).toBe(...)`.
- `transferir`: usuário implementou a primeira versão sem `await` nas
  chamadas de update/updateMany dentro do `$transaction` — bug crítico,
  quebrava a atomicidade (o crédito e a criação do registro rodavam antes
  do débito confirmar, e o `InsufficientFundsError` virava uma rejeição de
  promise não tratada). Corrigido com `await` em ambas as operações.
  Também corrigido um erro de nome de campo (`transactionFee` em vez de
  `feeCents` no `data` do `tx.transaction.create`).
- **Achado técnico importante, fora do que estava no roteiro:** Prisma 7
  não permite mais `new PrismaClient()` sem argumento — exige um *driver
  adapter* explícito (`@prisma/adapter-pg`, sobre o pacote `pg`). O
  `prisma.config.ts` só alimenta a CLI (`migrate`/`generate`/`validate`),
  não o client em runtime. Resolvido em `server/utils/prisma.ts`
  (infraestrutura, entregue direto, sem modo tutor).

**Dicas já dadas:** expliquei a diferença entre sentinel errors (Go) e
classes de erro + `instanceof` (TS) — não repetir do zero se o assunto
voltar. Também expliquei a mecânica de excess-property-checking do
TypeScript ficar menos confiável com tipos `XOR` grandes (motivo técnico
de o TS não ter pegado o erro de `feeCents`/`transactionFee` sozinho) —
mencionar só se for relevante de novo.

**Pendências / próximo passo sugerido:** Seção 4.2 da especificação — os
3 testes de concorrência contra o Postgres real (depósitos concorrentes,
depósito+saque concorrentes, dois saques concorrentes disputando o mesmo
saldo). Essa é a prova de verdade de que a correção de atomicidade
funciona — revisão de código sozinha não é suficiente aqui. Depois disso,
revisitar a decisão de camada de repositório (`server/repositories/`) que
ficou em aberto.

**Observações não bloqueantes registradas, meloradas depois:** estilo
misto `await (...).then(...)` no `transferir` (funciona, mas dá pra
simplificar); "conta de destino não existe" e "transferir pra si mesmo"
não tratados (fora do escopo explícito da Seção 4).

**Estado técnico:** `calculateFee` e `transferir` implementados e
passando typecheck/lint; 3 testes unitários de `calculateFee` passando
(nenhum teste de integração/concorrência ainda). Sessão encerrada com
commits granulares (um arquivo por commit) e push para
`https://github.com/MuriloFlores/bank-manager`.
