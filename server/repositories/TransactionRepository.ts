import type { Prisma } from '~/generated/prisma/client'
import type { Transaction } from '../domain/entities/transaction'

export interface TransactionRepository {
  create(transaction: Transaction, tx: Prisma.TransactionClient): Promise<Transaction>
}
