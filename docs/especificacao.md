# ContaCerta — Simulador de Transferências (substitui o Access Hub)

Simulador bancário simplificado: cada usuário tem uma conta com saldo, pode
transferir pra outro usuário por uma "chave" (como PIX), tem um tipo de
transferência com taxa percentual, vê os últimos destinatários usados, e tem
um extrato. Escopo pensado pra caber em ~8h reais de trabalho (4h hoje, 4h
quinta, revisão só na sexta).

**Por que esse projeto conversa bem com uma entrevista técnica:** o miolo
dele — mover dinheiro de uma conta pra outra sem nunca deixar o sistema num
estado inconsistente — é o tipo exato de pergunta que aparece em testes
técnicos de banco/fintech (você mesmo lembrou do teste do Itaú). Poucas
telas, mas uma decisão de arquitetura forte pra defender.

---

## 1. Escopo (rígido — não expanda sem cortar outra coisa)

**Dentro:**
- Registro/login (sem fluxo de aprovação de conta — isso era do projeto
  anterior, aqui simplifica: cadastrou, já pode logar)
- Cada usuário tem 1 conta com saldo e uma "chave" única (pode ser o próprio
  e-mail, mais simples que gerar código)
- Transferência tipo **PIX**: instantânea, sem taxa
- Transferência tipo **TED**: com taxa percentual (ex: 1,5% sobre o valor)
- Extrato: lista de transações (enviadas e recebidas)
- Últimos destinatários usados: lista derivada das últimas transações, não
  uma tabela separada

**Fora (não faça, mesmo se sobrar tempo — vira scope creep):**
- Painel de admin, aprovação de conta, papéis/permissões
- Mais de 2 tipos de transação
- Notificação, e-mail, 2FA
- Agendamento de transferência futura

---

## 2. Stack

Mesma da conversa anterior — Nuxt 3 full stack, Prisma, PostgreSQL (ou SQLite
pra agilizar o setup de hoje à noite, migra pra Postgres depois se quiser
publicar), JWT, Zod, Tailwind, Vitest pros testes.

---

## 3. Modelo de dados

```
User          (id, name, email, passwordHash)
Account       (id, userId, balanceCents: Int, pixKey: String @unique)
Transaction   (id, fromAccountId, toAccountId, type: pix|ted,
               amountCents, feeCents, createdAt)
```

**Duas decisões que valem a pena defender numa entrevista:**

- **Dinheiro como inteiro em centavos (`balanceCents`), nunca float.**
  Ponto factual, não estilístico: `0.1 + 0.2` não dá `0.3` em ponto
  flutuante — em dinheiro isso não é cosmético, é bug de produção. Guarde
  tudo em centavos inteiros e só formata pra reais na exibição.
- **`Transaction` já é o extrato E a auditoria.** Não precisa de uma tabela
  separada de log — cada transferência gravada é o próprio histórico. Uma
  tabela, dois usos.

**Últimos destinatários:** não crie tabela de "favoritos". É uma query:
pega as últimas N transações onde `fromAccountId = minhaConta`, agrupa por
`toAccountId`, ordena pela mais recente. Uma fonte de verdade só — se
guardasse numa tabela separada, ela poderia dessincronizar do extrato real.

---

## 4. A parte que mais importa: transferência atômica

Esse é o núcleo do projeto. Uma transferência precisa, na mesma operação:

1. Checar se `fromAccount.balanceCents >= amountCents + feeCents`
2. Debitar da conta de origem
3. Creditar na conta de destino
4. Criar o registro de `Transaction`

Se qualquer passo falhar no meio (ex: crash do processo depois de debitar mas
antes de creditar), o sistema não pode ficar com dinheiro "sumido". Por isso
os 4 passos rodam dentro de **uma transação de banco** (`prisma.$transaction`):
ou tudo aplica, ou nada aplica.

```
// service — pseudocódigo pra você escrever o corpo real
async function transferir(fromAccountId, toAccountId, amountCents, type) {
  const fee = calcularTaxa(type, amountCents)   // função pura, fácil de testar
  await prisma.$transaction(async (tx) => {
    // 1. relê o saldo DENTRO da transação (evita corrida entre 2 pedidos simultâneos)
    // 2. valida saldo suficiente, senão lança erro (rollback automático)
    // 3. decrementa origem, incrementa destino
    // 4. cria o registro de Transaction
  })
}
```

**Cálculo de taxa como config, não if/else espalhado** (evita
overengineering e evita gambiarra ao mesmo tempo):
```
const REGRAS_TAXA = {
  pix: { percentual: 0 },
  ted: { percentual: 0.015 },
}
function calcularTaxa(tipo, amountCents) {
  return Math.round(amountCents * REGRAS_TAXA[tipo].percentual)
}
```
Adicionar um 3º tipo no futuro = adicionar uma linha no objeto, não mexer em
lógica espalhada pelo código.

**Ponto de discussão extra pra entrevista (mesmo sem implementar):** condição
de corrida se o mesmo usuário disparar 2 transferências ao mesmo tempo — como
`prisma.$transaction` isola a leitura+escrita do saldo, a segunda operação
espera a primeira terminar antes de ler o saldo. Saber explicar isso de boca
já é forte, não precisa de mais código pra isso.

### 4.1 Tornando resistente a concorrência (sem lock pesado)

**O problema (lost update):** dois requests chegam quase juntos pra mesma
conta — um depósito e um saque. Se o código faz "lê o saldo → calcula novo
valor em memória → grava", o segundo request pode ler o saldo *antes* do
primeiro terminar de gravar, e a gravação de um apaga o efeito do outro. Numa
conta bancária isso é dinheiro sumindo de verdade, não só um bug cosmético.

**A solução simples (e correta) — update condicional atômico**, sem precisar
de lock explícito nem de reler o saldo em memória:

```js
// Depósito: incrementar é sempre seguro, mesmo com N depósitos concorrentes.
// O SQL gerado é "UPDATE account SET balance = balance + X", não
// "lê valor, soma em JS, grava" — o próprio banco faz a soma atomicamente.
await tx.account.update({
  where: { id: accountId },
  data: { balanceCents: { increment: amountCents } },
})

// Saque/débito: a validação de saldo suficiente PRECISA estar dentro do
// próprio UPDATE, não numa leitura separada antes — senão dois saques
// concorrentes podem passar na checagem "saldo >= valor" ao mesmo tempo,
// os dois decrementarem, e a conta ficar negativa.
const resultado = await tx.account.updateMany({
  where: { id: accountId, balanceCents: { gte: totalDebito } },
  data: { balanceCents: { decrement: totalDebito } },
})
if (resultado.count === 0) {
  throw new Error('Saldo insuficiente') // dispara rollback da transação
}
```

**Por que isso funciona sem lock explícito:** o próprio `UPDATE` do Postgres
já bloqueia a linha durante a operação — um segundo `UPDATE` na mesma linha
espera o primeiro terminar antes de aplicar sua própria condição `WHERE`.
Colocando a condição de saldo suficiente *dentro* da cláusula `WHERE` do
update (em vez de checar antes, em memória), você elimina a janela de tempo
onde a condição de corrida acontece. Isso é mais simples que `SELECT ... FOR
UPDATE` e resolve exatamente o caso que você descreveu, sem overengineering.
Se um dia precisar de invariantes entre múltiplas linhas ao mesmo tempo, aí
sim vale considerar isolamento `SERIALIZABLE` — mas não é o caso aqui.

### 4.2 Testes de concorrência na API

O ponto central: esses testes só fazem sentido contra um **banco real de
teste** (não contra um Prisma mockado) — o próprio comportamento que você
quer provar é do banco de dados, não da sua função em JS. Mockar esconderia
exatamente o bug que você quer pegar.

Três casos que valem a pena escrever (`Promise.all` disparando requests em
paralelo contra o endpoint real):

1. **Depósitos concorrentes:** dispara 10 depósitos de R$10 simultâneos numa
   conta com saldo 0. Espera saldo final = R$100 exatos — se o `increment`
   não fosse atômico, alguns depósitos se perderiam e o total ficaria menor.
2. **Depósito + saque concorrentes:** dispara 1 saque e 5 depósitos ao mesmo
   tempo. Espera saldo final = inicial + depósitos - saque, não importa a
   ordem de chegada.
3. **Saques concorrentes que excedem o saldo:** conta com R$100, dispara 2
   saques de R$70 ao mesmo tempo. Espera que **exatamente um** tenha sucesso
   (resposta 200) e o outro falhe com "saldo insuficiente" (resposta 4xx) —
   e que o saldo final nunca fique negativo. Esse é o teste que mais
   impressiona numa entrevista, porque prova a condição de corrida que você
   corrigiu, não só o caminho feliz.

```js
// pseudocódigo do teste 3, pra você escrever com Vitest
const [r1, r2] = await Promise.all([
  fetch('/api/transactions', { method: 'POST', body: saque70 }),
  fetch('/api/transactions', { method: 'POST', body: saque70 }),
])
const statuses = [r1.status, r2.status].sort()
expect(statuses).toEqual([200, 400]) // um passa, um falha
const conta = await buscarConta(accountId)
expect(conta.balanceCents).toBeGreaterThanOrEqual(0)
```

---

## 5. Arquitetura (mesmo padrão da conversa anterior, mais enxuto)

```
server/
  api/
    auth/          (register, login)
    account/        (me, recent-recipients)
    transactions/   (index: GET extrato + POST criar)
  services/
    transactionService.ts   → calcularTaxa + transferir (a lógica de negócio)
  repositories/
    accountRepository.ts
    transactionRepository.ts
  utils/
    auth.ts, prisma.ts

pages/
  login.vue
  index.vue          → dashboard: saldo, form de transferência, últimos destinatários, extrato

composables/
  useAuth.ts, useAccount.ts, useTransactions.ts
```

Handler → service → repository, igual antes. O `transactionService` é a
única peça que precisa de teste unitário forte — é onde mora a regra que
importa.

---

## 6. Estilo (reaproveita a lógica da conversa anterior, paleta ajustada)

Foge do clichê "banco = verde ou preto+dourado". Usa a mesma base neutra de
console/ferramenta séria, com **valores monetários sempre em monoespaçada**
(alinhamento de dígitos importa em extrato — reparar que colunas de número
desalinhadas em fonte proporcional é o tipo de detalhe que devs de fintech
notam):

| Token | Hex | Uso |
|---|---|---|
| `--bg` | `#F6F7F9` | fundo |
| `--surface` | `#FFFFFF` | cards |
| `--ink` | `#161B26` | texto principal |
| `--ink-muted` | `#616B7D` | texto secundário |
| `--border` | `#E3E6EB` | divisórias |
| `--accent` | `#0F4C81` | ações primárias — azul petróleo, transmite solidez sem cair no verde-dinheiro clichê |
| `--positive` | `#1E7B4D` | valor recebido no extrato |
| `--negative` | `#B0322A` | valor enviado no extrato |

Tipografia: Inter pro resto, **JetBrains Mono** pros valores em reais e pela
chave PIX — dá legibilidade de dado financeiro real.

---

## 7. Regras pro Claude Code (iguais à conversa anterior, reforçando o essencial)

> - Não escreva `transactionService.ts` inteiro de uma vez — essa é a parte
>   que eu preciso entender de verdade. Me dê a assinatura e o pseudocódigo,
>   eu escrevo o corpo da transação atômica.
> - Pode gerar direto: schema Prisma, boilerplate de rotas, componentes de UI
>   simples (formulário, lista).
> - Sempre que eu terminar uma parte, me faça 1 pergunta sobre ela antes de
>   seguir — simula o que vou ouvir na entrevista.
> - Não adicione tipos de transação, tabelas ou telas além do escopo da
>   seção 1 sem eu pedir.
