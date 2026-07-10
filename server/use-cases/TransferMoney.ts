import { prisma } from '../utils/prisma'
import type { TransactionType } from '~/generated/prisma/enums'
import { Transaction } from '../domain/entities/transaction'
import type { AccountRepository } from '../repositories/AccountRepository'
import type { TransactionRepository } from '../repositories/TransactionRepository'

export class TransferMoney {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly transactionRepository: TransactionRepository,
  ) {}

  async execute(
    fromAccountId: string,
    toAccountId: string,
    amountCents: number,
    type: TransactionType,
  ): Promise<Transaction> {
    const transaction = Transaction.create(fromAccountId, toAccountId, type, amountCents)
    const [firstLockId, secondLockId] = [fromAccountId, toAccountId].sort() as [string, string]

    return prisma.$transaction(async (tx) => {
      const first = await this.accountRepository.findByIdForUpdate(firstLockId, tx)
      const second = await this.accountRepository.findByIdForUpdate(secondLockId, tx)
      const fromAccount = first.id === fromAccountId ? first : second
      const toAccount = first.id === fromAccountId ? second : first

      fromAccount.debit(amountCents + transaction.feeCents)
      toAccount.credit(amountCents)

      await this.accountRepository.save(fromAccount, tx)
      await this.accountRepository.save(toAccount, tx)
      await this.transactionRepository.create(transaction, tx)

      return transaction
    })
  }
}
