import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../utils/prisma'
import { InsufficientFundsError } from '../domain/errors'
import { PrismaAccountRepository } from '../repositories/PrismaAccountRepository'
import { PrismaTransactionRepository } from '../repositories/PrismaTransactionRepository'
import { TransferMoney } from './TransferMoney'

describe('TransferMoney — concorrência', () => {
  let sourceUserId: string
  let sourceAccountId: string
  let destUserId: string
  let destAccountId: string
  const transferMoney = new TransferMoney(new PrismaAccountRepository(), new PrismaTransactionRepository())

  beforeEach(async () => {
    const sourceUser = await prisma.user.create({
      data: { name: 'Origem', email: `origem-${randomUUID()}@teste.com`, passwordHash: 'hash' },
    })
    sourceUserId = sourceUser.id
    const sourceAccount = await prisma.account.create({
      data: { userId: sourceUserId, pixKey: `pix-${randomUUID()}`, balanceCents: 0 },
    })
    sourceAccountId = sourceAccount.id

    const destUser = await prisma.user.create({
      data: { name: 'Destino', email: `destino-${randomUUID()}@teste.com`, passwordHash: 'hash' },
    })
    destUserId = destUser.id
    const destAccount = await prisma.account.create({
      data: { userId: destUserId, pixKey: `pix-${randomUUID()}`, balanceCents: 0 },
    })
    destAccountId = destAccount.id
  })

  afterEach(async () => {
    await prisma.transaction.deleteMany({
      where: { OR: [{ fromAccountId: sourceAccountId }, { fromAccountId: destAccountId }] },
    })
    await prisma.account.deleteMany({ where: { id: { in: [sourceAccountId, destAccountId] } } })
    await prisma.user.deleteMany({ where: { id: { in: [sourceUserId, destUserId] } } })
  })

  it('soma corretamente 10 depósitos de R$10 concorrentes', async () => {
    await prisma.account.update({ where: { id: sourceAccountId }, data: { balanceCents: 10000 } })

    await Promise.all(
      Array.from({ length: 10 }, () => transferMoney.execute(sourceAccountId, destAccountId, 1000, 'PIX')),
    )

    const dest = await prisma.account.findUniqueOrThrow({ where: { id: destAccountId } })
    expect(dest.balanceCents).toBe(10000)
  })

  it('resolve corretamente 1 saque e 5 depósitos concorrentes', async () => {
    await prisma.account.update({ where: { id: sourceAccountId }, data: { balanceCents: 5000 } })
    await prisma.account.update({ where: { id: destAccountId }, data: { balanceCents: 1000 } })

    const withdrawal = transferMoney.execute(destAccountId, sourceAccountId, 300, 'PIX')
    const deposits = Array.from({ length: 5 }, () =>
      transferMoney.execute(sourceAccountId, destAccountId, 1000, 'PIX'),
    )

    await Promise.all([withdrawal, ...deposits])

    const dest = await prisma.account.findUniqueOrThrow({ where: { id: destAccountId } })
    expect(dest.balanceCents).toBe(1000 + 5 * 1000 - 300)
  })

  it('permite só um de dois saques concorrentes que excedem o saldo', async () => {
    await prisma.account.update({ where: { id: destAccountId }, data: { balanceCents: 10000 } })

    const results = await Promise.allSettled([
      transferMoney.execute(destAccountId, sourceAccountId, 7000, 'PIX'),
      transferMoney.execute(destAccountId, sourceAccountId, 7000, 'PIX'),
    ])

    const fulfilled = results.filter((result) => result.status === 'fulfilled')
    const rejected = results.filter((result) => result.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(InsufficientFundsError)

    const dest = await prisma.account.findUniqueOrThrow({ where: { id: destAccountId } })
    expect(dest.balanceCents).toBeGreaterThanOrEqual(0)
    expect(dest.balanceCents).toBe(10000 - 7000)
  })
})
