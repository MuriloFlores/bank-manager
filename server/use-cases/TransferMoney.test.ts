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
  const transferMoney = new TransferMoney(new PrismaAccountRepository(), new PrismaTransactionRepository())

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
    ;[fromAccountId, toAccountId] = ids as [string, string]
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
    await prisma.account.update({ where: { id: fromAccountId }, data: { balanceCents: 2000 } })
    await transferMoney.execute(fromAccountId, toAccountId, 1000, 'TED')
    const from = await prisma.account.findUniqueOrThrow({ where: { id: fromAccountId } })
    expect(from.balanceCents).toBe(2000 - 1000 - 15)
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
