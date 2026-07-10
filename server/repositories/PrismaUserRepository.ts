import type { Prisma } from '~/generated/prisma/client'
import { User } from '../domain/entities/user'
import type { UserRepository } from './UserRepository'
import { prisma } from '../utils/prisma'

export class PrismaUserRepository implements UserRepository {
  async create(user: User, tx?: Prisma.TransactionClient): Promise<User> {
    const client = tx ?? prisma
    await client.user.create({
      data: {
        id: user.getId(),
        name: user.getName(),
        email: user.getEmail().toString(),
        passwordHash: user.getPasswordHash(),
      },
    })

    return user
  }

  async findById(id: string): Promise<User | null> {
    const row = await prisma.user.findUnique({ where: { id } })
    if (!row) {
      return null
    }

    return User.reconstitute({
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.passwordHash,
    })
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = await prisma.user.findUnique({ where: { email } })
    if (!row) {
      return null
    }

    return User.reconstitute({
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.passwordHash,
    })
  }
}
