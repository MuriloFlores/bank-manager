import { z } from 'zod'
import { RegisterUser } from '../../use-cases/RegisterUser'
import { PrismaUserRepository } from '../../repositories/PrismaUserRepository'
import { PrismaAccountRepository } from '../../repositories/PrismaAccountRepository'
import { handleApiError } from '../../utils/handleApiError'

const bodySchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(1),
})

const registerUser = new RegisterUser(new PrismaUserRepository(), new PrismaAccountRepository())

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event)
    const { name, email, password } = bodySchema.parse(body)

    const { user, account } = await registerUser.execute(name, email, password)

    setResponseStatus(event, 201)
    return {
      id: user.getId(),
      name: user.getName(),
      email: user.getEmail().toString(),
      pixKey: account.pixKey,
    }
  } catch (error) {
    handleApiError(error)
  }
})
