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
