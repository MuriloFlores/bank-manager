import { requireUserId } from '../../utils/auth'
import { PrismaAccountRepository } from '../../repositories/PrismaAccountRepository'
import { AccountNotFoundError } from '../../domain/errors'
import { handleApiError } from '../../utils/handleApiError'

const accountRepository = new PrismaAccountRepository()

export default defineEventHandler(async (event) => {
  try {
    const userId = await requireUserId(getHeader(event, 'authorization'))
    const account = await accountRepository.findByUserId(userId)
    if (!account) {
      throw new AccountNotFoundError()
    }

    return {
      id: account.id,
      balanceCents: account.balanceCents,
      pixKey: account.pixKey,
    }
  } catch (error) {
    handleApiError(error)
  }
})
