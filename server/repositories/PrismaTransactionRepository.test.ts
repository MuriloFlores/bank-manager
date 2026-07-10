import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../utils/prisma'
import { Transaction } from '../domain/entities/transaction'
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
    ;[fromAccountId, toAccountId] = ids as [string, string]
  })

  afterEach(async () => {
    await prisma.transaction.deleteMany({
      where: { OR: [{ fromAccountId }, { fromAccountId: toAccountId }] },
    })
    await prisma.account.deleteMany({ where: { id: { in: [fromAccountId, toAccountId] } } })
    await prisma.user.deleteMany({ where: { id: { in: userIds } } })
  })

  it('persiste uma transação e a retorna com o id definitivo do banco', async () => {
    const transaction = Transaction.create(fromAccountId, toAccountId, 'PIX', 1000)
    const saved = await prisma.$transaction((tx) => repository.create(transaction, tx))
    const found = await prisma.transaction.findUniqueOrThrow({ where: { id: saved.id } })
    expect(found.amountCents).toBe(1000)
  })

  it('encontra transações enviadas e recebidas por uma conta, mais recente primeiro', async () => {
    const sent = Transaction.create(fromAccountId, toAccountId, 'PIX', 100)
    const received = Transaction.create(toAccountId, fromAccountId, 'PIX', 200)
    await prisma.$transaction((tx) => repository.create(sent, tx))
    await prisma.$transaction((tx) => repository.create(received, tx))

    const history = await repository.findByAccountId(fromAccountId)

    expect(history).toHaveLength(2)
    expect(history.map((entry) => entry.id).sort()).toEqual([sent.id, received.id].sort())
  })

  it('encontra os destinatários recentes de uma conta, sem repetir', async () => {
    const first = Transaction.create(fromAccountId, toAccountId, 'PIX', 100)
    await prisma.$transaction((tx) => repository.create(first, tx))
    const second = Transaction.create(fromAccountId, toAccountId, 'PIX', 200)
    await prisma.$transaction((tx) => repository.create(second, tx))

    const recipients = await repository.findRecentRecipientIds(fromAccountId)

    expect(recipients).toEqual([toAccountId])
  })
})
