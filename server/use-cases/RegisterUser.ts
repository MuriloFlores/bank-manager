import { prisma } from '../utils/prisma'
import { User } from '../domain/entities/user'
import { Account } from '../domain/entities/account'
import { EmailAlreadyInUseError } from '../domain/errors'
import type { UserRepository } from '../repositories/UserRepository'
import type { AccountRepository } from '../repositories/AccountRepository'

export class RegisterUser {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly accountRepository: AccountRepository,
  ) {}

  async execute(name: string, email: string, password: string): Promise<{ user: User; account: Account }> {
    const existing = await this.userRepository.findByEmail(email)
    if (existing) {
      throw new EmailAlreadyInUseError()
    }

    const user = await User.create(name, email, password)
    const account = new Account({
      id: crypto.randomUUID(),
      userId: user.getId(),
      balanceCents: 0,
      pixKey: user.getEmail().toString(),
    })

    return prisma.$transaction(async (tx) => {
      await this.userRepository.create(user, tx)
      await this.accountRepository.create(account, tx)
      return { user, account }
    })
  }
}
