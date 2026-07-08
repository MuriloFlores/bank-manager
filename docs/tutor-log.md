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
