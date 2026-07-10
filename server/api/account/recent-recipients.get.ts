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

    const recipientIds = await transactionRepository.findRecentRecipientIds(account.id)
    const recipients = await Promise.all(recipientIds.map((id) => accountRepository.findById(id)))

    return recipients
      .filter((recipient) => recipient !== null)
      .map((recipient) => ({ id: recipient.id, pixKey: recipient.pixKey }))
  } catch (error) {
    handleApiError(error)
  }
})
