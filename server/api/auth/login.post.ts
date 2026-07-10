import { z } from 'zod'
import { LoginUser } from '../../use-cases/LoginUser'
import { PrismaUserRepository } from '../../repositories/PrismaUserRepository'
import { handleApiError } from '../../utils/handleApiError'

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

const loginUser = new LoginUser(new PrismaUserRepository())

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event)
    const { email, password } = bodySchema.parse(body)

    const { token } = await loginUser.execute(email, password)

    return { token }
  } catch (error) {
    handleApiError(error)
  }
})
