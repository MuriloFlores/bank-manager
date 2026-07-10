import type { Prisma } from '~/generated/prisma/client'
import type { User } from '../domain/entities/user'

export interface UserRepository {
  create(user: User, tx?: Prisma.TransactionClient): Promise<User>
  findById(id: string): Promise<User | null>
  findByEmail(email: string): Promise<User | null>
}
