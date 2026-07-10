import type { Prisma } from '~/generated/prisma/client'
import type { Account } from '../domain/entities/account'

export interface AccountRepository {
  create(account: Account, tx?: Prisma.TransactionClient): Promise<Account>
  findById(id: string): Promise<Account | null>
  findByIdForUpdate(id: string, tx: Prisma.TransactionClient): Promise<Account>
  findByPixKey(pixKey: string): Promise<Account | null>
  findByUserId(userId: string): Promise<Account | null>
  save(account: Account, tx: Prisma.TransactionClient): Promise<void>
}
