import type { Prisma } from '~/generated/prisma/client'
import type { Transaction } from '../domain/entities/transaction'
import type { TransactionRepository } from './TransactionRepository'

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
}
