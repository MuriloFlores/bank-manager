import type { Prisma } from '~/generated/prisma/client'
import type { Account } from '../domain/entities/account'

export interface AccountRepository {
  findByIdForUpdate(id: string, tx: Prisma.TransactionClient): Promise<Account>
  save(account: Account, tx: Prisma.TransactionClient): Promise<void>
}
