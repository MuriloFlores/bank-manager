import type { Prisma } from '~/generated/prisma/client'
import { Transaction } from '../domain/entities/transaction'
import type { TransactionRepository } from './TransactionRepository'
import { prisma } from '../utils/prisma'

export class PrismaTransactionRepository implements TransactionRepository {
  async create(transaction: Transaction, tx: Prisma.TransactionClient): Promise<Transaction> {
    await tx.transaction.create({
      data: {
        id: transaction.id,
        fromAccountId: transaction.fromAccountId,
        toAccountId: transaction.toAccountId,
        type: transaction.type,
        amountCents: transaction.amountCents,
        feeCents: transaction.feeCents,
        createdAt: transaction.createdAt,
      },
    })

    return transaction
  }

  async findByAccountId(accountId: string, limit = 50): Promise<Transaction[]> {
    const rows = await prisma.transaction.findMany({
      where: { OR: [{ fromAccountId: accountId }, { toAccountId: accountId }] },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    return rows.map((row) =>
      Transaction.reconstitute({
        id: row.id,
        fromAccountId: row.fromAccountId,
        toAccountId: row.toAccountId,
        type: row.type,
        amountCents: row.amountCents,
        feeCents: row.feeCents,
        createdAt: row.createdAt,
      }),
    )
  }

  async findRecentRecipientIds(accountId: string, limit = 5): Promise<string[]> {
    const rows = await prisma.transaction.findMany({
      where: { fromAccountId: accountId },
      orderBy: { createdAt: 'desc' },
      distinct: ['toAccountId'],
      take: limit,
    })

    return rows.map((row) => row.toAccountId)
  }
}
