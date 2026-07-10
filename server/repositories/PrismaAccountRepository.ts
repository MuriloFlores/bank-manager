import type { Prisma } from '~/generated/prisma/client'
import { Account } from '../domain/entities/account'
import { AccountNotFoundError } from '../domain/errors'
import type { AccountRepository } from './AccountRepository'

interface AccountRow {
  id: string
  userId: string
  balanceCents: number
  pixKey: string
}

export class PrismaAccountRepository implements AccountRepository {
  async findByIdForUpdate(id: string, tx: Prisma.TransactionClient): Promise<Account> {
    const rows = await tx.$queryRaw<AccountRow[]>`
      SELECT id, "userId", "balanceCents", "pixKey"
      FROM accounts
      WHERE id = ${id}::uuid
      FOR UPDATE
    `

    const row = rows[0]
    if (!row) {
      throw new AccountNotFoundError()
    }

    return new Account({
      id: row.id,
      userId: row.userId,
      balanceCents: row.balanceCents,
      pixKey: row.pixKey,
    })
  }

  async save(account: Account, tx: Prisma.TransactionClient): Promise<void> {
    await tx.account.update({
      where: { id: account.id },
      data: { balanceCents: account.balanceCents },
    })
  }
}
