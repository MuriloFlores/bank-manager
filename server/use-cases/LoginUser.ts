import type { User } from '../domain/entities/user'
import { InvalidCredentialsError } from '../domain/errors'
import type { UserRepository } from '../repositories/UserRepository'
import { signToken } from '../utils/auth'

export class LoginUser {
  constructor(private readonly userRepository: UserRepository) {}

  async execute(email: string, password: string): Promise<{ user: User; token: string }> {
    const user = await this.userRepository.findByEmail(email)
    if (!user) {
      throw new InvalidCredentialsError()
    }

    const isValid = await user.verifyPassword(password)
    if (!isValid) {
      throw new InvalidCredentialsError()
    }

    const token = await signToken(user.getId())
    return { user, token }
  }
}
