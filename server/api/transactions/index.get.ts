import { requireUserId } from '../../utils/auth'
import { PrismaAccountRepository } from '../../repositories/PrismaAccountRepository'
import { PrismaTransactionRepository } from '../../repositories/PrismaTransactionRepository'
import { AccountNotFoundError } from '../../domain/errors'
import { handleApiError } from '../../utils/handleApiError'

const accountRepository = new PrismaAccountRepository()
const transactionRepository = new PrismaTransactionRepository()

export default defineEventHandler(async (event) => {
  try {
    const userId = await requireUserId(getHeader(event, 'authorization'))
    const account = await accountRepository.findByUserId(userId)
    if (!account) {
      throw new AccountNotFoundError()
    }

    const transactions = await transactionRepository.findByAccountId(account.id)

    return transactions.map((transaction) => ({
      id: transaction.id,
      direction: transaction.fromAccountId === account.id ? 'sent' : 'received',
      amountCents: transaction.amountCents,
      feeCents: transaction.feeCents,
      type: transaction.type,
      createdAt: transaction.createdAt,
    }))
  } catch (error) {
    handleApiError(error)
  }
})
