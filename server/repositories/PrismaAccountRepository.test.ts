import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../utils/prisma'
import { Account } from '../domain/entities/account'
import { PrismaAccountRepository } from './PrismaAccountRepository'

describe('PrismaAccountRepository', () => {
  let userId: string
  let accountId: string
  let pixKey: string
  const repository = new PrismaAccountRepository()

  beforeEach(async () => {
    const email = `teste-${randomUUID()}@teste.com`
    pixKey = `pix-${randomUUID()}`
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

  it('encontra a conta pela pixKey', async () => {
    const found = await repository.findByPixKey(pixKey)
    expect(found?.id).toBe(accountId)
  })

  it('retorna null quando a pixKey não existe', async () => {
    const found = await repository.findByPixKey(`inexistente-${randomUUID()}`)
    expect(found).toBeNull()
  })

  it('encontra a conta pelo userId', async () => {
    const found = await repository.findByUserId(userId)
    expect(found?.id).toBe(accountId)
  })

  it('encontra a conta pelo id, sem lock', async () => {
    const found = await repository.findById(accountId)
    expect(found?.id).toBe(accountId)
    expect(found?.balanceCents).toBe(1000)
  })

  it('retorna null quando o id não existe (findById)', async () => {
    const found = await repository.findById(randomUUID())
    expect(found).toBeNull()
  })

  it('cria uma conta nova', async () => {
    const newUser = await prisma.user.create({
      data: { name: 'Outro', email: `outro-${randomUUID()}@teste.com`, passwordHash: 'hash' },
    })
    const newPixKey = `pix-${randomUUID()}`
    const account = new Account({ id: randomUUID(), userId: newUser.id, balanceCents: 0, pixKey: newPixKey })

    const created = await repository.create(account)

    const found = await prisma.account.findUniqueOrThrow({ where: { id: created.id } })
    expect(found.pixKey).toBe(newPixKey)
    expect(found.balanceCents).toBe(0)

    await prisma.account.delete({ where: { id: created.id } })
    await prisma.user.delete({ where: { id: newUser.id } })
  })
})
