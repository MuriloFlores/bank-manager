import { randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { prisma } from '../utils/prisma'
import { EmailAlreadyInUseError } from '../domain/errors'
import { PrismaUserRepository } from '../repositories/PrismaUserRepository'
import { PrismaAccountRepository } from '../repositories/PrismaAccountRepository'
import { RegisterUser } from './RegisterUser'

describe('RegisterUser', () => {
  let createdUserId: string | undefined
  const registerUser = new RegisterUser(new PrismaUserRepository(), new PrismaAccountRepository())

  afterEach(async () => {
    if (createdUserId) {
      await prisma.account.deleteMany({ where: { userId: createdUserId } })
      await prisma.user.delete({ where: { id: createdUserId } })
    }
    createdUserId = undefined
  })

  it('cria um usuário e uma conta vinculada, com pixKey igual ao e-mail', async () => {
    const email = `ana-${randomUUID()}@teste.com`
    const { user, account } = await registerUser.execute('Ana', email, 'SenhaForte123!')
    createdUserId = user.getId()

    expect(account.userId).toBe(user.getId())
    expect(account.pixKey).toBe(email)
    expect(account.balanceCents).toBe(0)

    const savedUser = await prisma.user.findUniqueOrThrow({ where: { id: user.getId() } })
    const savedAccount = await prisma.account.findUniqueOrThrow({ where: { userId: user.getId() } })
    expect(savedUser.email).toBe(email)
    expect(savedAccount.pixKey).toBe(email)
  })

  it('lança EmailAlreadyInUseError se o e-mail já estiver cadastrado', async () => {
    const email = `ana-${randomUUID()}@teste.com`
    const { user } = await registerUser.execute('Ana', email, 'SenhaForte123!')
    createdUserId = user.getId()

    await expect(registerUser.execute('Outra Ana', email, 'OutraSenha123!')).rejects.toThrow(
      EmailAlreadyInUseError,
    )
  })
})
