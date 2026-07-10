import { randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { prisma } from '../utils/prisma'
import { User } from '../domain/entities/user'
import { PrismaUserRepository } from './PrismaUserRepository'

describe('PrismaUserRepository', () => {
  let createdId: string | undefined
  const repository = new PrismaUserRepository()

  afterEach(async () => {
    if (createdId) await prisma.user.delete({ where: { id: createdId } })
    createdId = undefined
  })

  it('cria e depois encontra o usuário pelo id', async () => {
    const user = await User.create('Ana', `ana-${randomUUID()}@teste.com`, 'SenhaForte123!')
    const saved = await repository.create(user)
    createdId = saved.getId()
    const found = await repository.findById(saved.getId())
    expect(found?.getEmail().toString()).toBe(user.getEmail().toString())
  })

  it('retorna null quando o usuário não existe', async () => {
    const found = await repository.findById(randomUUID())
    expect(found).toBeNull()
  })

  it('encontra o usuário pelo e-mail', async () => {
    const email = `ana-${randomUUID()}@teste.com`
    const user = await User.create('Ana', email, 'SenhaForte123!')
    const saved = await repository.create(user)
    createdId = saved.getId()

    const found = await repository.findByEmail(email)
    expect(found?.getId()).toBe(saved.getId())
  })

  it('retorna null quando o e-mail não existe', async () => {
    const found = await repository.findByEmail(`inexistente-${randomUUID()}@teste.com`)
    expect(found).toBeNull()
  })
})
