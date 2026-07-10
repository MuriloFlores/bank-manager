import { z } from 'zod'
import { requireUserId } from '../../utils/auth'
import { PrismaAccountRepository } from '../../repositories/PrismaAccountRepository'
import { PrismaTransactionRepository } from '../../repositories/PrismaTransactionRepository'
import { TransferMoney } from '../../use-cases/TransferMoney'
import { AccountNotFoundError } from '../../domain/errors'
import { handleApiError } from '../../utils/handleApiError'

const bodySchema = z.object({
  toPixKey: z.string().min(1),
  amountCents: z.number().int().positive(),
  type: z.enum(['PIX', 'TED']),
})

const accountRepository = new PrismaAccountRepository()
const transferMoney = new TransferMoney(accountRepository, new PrismaTransactionRepository())

export default defineEventHandler(async (event) => {
  try {
    const userId = await requireUserId(getHeader(event, 'authorization'))
    const body = await readBody(event)
    const { toPixKey, amountCents, type } = bodySchema.parse(body)

    const fromAccount = await accountRepository.findByUserId(userId)
    if (!fromAccount) {
      throw new AccountNotFoundError()
    }

    const toAccount = await accountRepository.findByPixKey(toPixKey)
    if (!toAccount) {
      throw new AccountNotFoundError('Chave PIX de destino não encontrada')
    }

    const transaction = await transferMoney.execute(fromAccount.id, toAccount.id, amountCents, type)

    setResponseStatus(event, 201)
    return {
      id: transaction.id,
      amountCents: transaction.amountCents,
      feeCents: transaction.feeCents,
      type: transaction.type,
      createdAt: transaction.createdAt,
    }
  } catch (error) {
    handleApiError(error)
  }
})
