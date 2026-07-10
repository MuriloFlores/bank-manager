import type { Prisma } from '~/generated/prisma/client'
import { Account } from '../domain/entities/account'
import { AccountNotFoundError } from '../domain/errors'
import type { AccountRepository } from './AccountRepository'
import { prisma } from '../utils/prisma'

interface AccountRow {
  id: string
  userId: string
  balanceCents: number
  pixKey: string
}

export class PrismaAccountRepository implements AccountRepository {
  async create(account: Account, tx?: Prisma.TransactionClient): Promise<Account> {
    const client = tx ?? prisma
    await client.account.create({
      data: {
        id: account.id,
        userId: account.userId,
        balanceCents: account.balanceCents,
        pixKey: account.pixKey,
      },
    })

    return account
  }

  async findByPixKey(pixKey: string): Promise<Account | null> {
    const row = await prisma.account.findUnique({ where: { pixKey } })
    if (!row) {
      return null
    }

    return new Account({
      id: row.id,
      userId: row.userId,
      balanceCents: row.balanceCents,
      pixKey: row.pixKey,
    })
  }

  async findById(id: string): Promise<Account | null> {
    const row = await prisma.account.findUnique({ where: { id } })
    if (!row) {
      return null
    }

    return new Account({
      id: row.id,
      userId: row.userId,
      balanceCents: row.balanceCents,
      pixKey: row.pixKey,
    })
  }

  async findByUserId(userId: string): Promise<Account | null> {
    const row = await prisma.account.findUnique({ where: { userId } })
    if (!row) {
      return null
    }

    return new Account({
      id: row.id,
      userId: row.userId,
      balanceCents: row.balanceCents,
      pixKey: row.pixKey,
    })
  }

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
