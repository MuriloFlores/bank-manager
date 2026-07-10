import { randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { prisma } from '../utils/prisma'
import { InvalidCredentialsError } from '../domain/errors'
import { verifyToken } from '../utils/auth'
import { PrismaUserRepository } from '../repositories/PrismaUserRepository'
import { PrismaAccountRepository } from '../repositories/PrismaAccountRepository'
import { RegisterUser } from './RegisterUser'
import { LoginUser } from './LoginUser'

describe('LoginUser', () => {
  let createdUserId: string | undefined
  const registerUser = new RegisterUser(new PrismaUserRepository(), new PrismaAccountRepository())
  const loginUser = new LoginUser(new PrismaUserRepository())

  afterEach(async () => {
    if (createdUserId) {
      await prisma.account.deleteMany({ where: { userId: createdUserId } })
      await prisma.user.delete({ where: { id: createdUserId } })
    }
    createdUserId = undefined
  })

  it('autentica com credenciais corretas e devolve um token válido', async () => {
    const email = `ana-${randomUUID()}@teste.com`
    const { user } = await registerUser.execute('Ana', email, 'SenhaForte123!')
    createdUserId = user.getId()

    const { token } = await loginUser.execute(email, 'SenhaForte123!')
    const payload = await verifyToken(token)
    expect(payload.userId).toBe(user.getId())
  })

  it('lança InvalidCredentialsError para senha errada', async () => {
    const email = `ana-${randomUUID()}@teste.com`
    const { user } = await registerUser.execute('Ana', email, 'SenhaForte123!')
    createdUserId = user.getId()

    await expect(loginUser.execute(email, 'SenhaErrada123!')).rejects.toThrow(InvalidCredentialsError)
  })

  it('lança InvalidCredentialsError para e-mail inexistente', async () => {
    await expect(loginUser.execute(`inexistente-${randomUUID()}@teste.com`, 'SenhaForte123!')).rejects.toThrow(
      InvalidCredentialsError,
    )
  })
})
