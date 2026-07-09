import argon2 from 'argon2'
import { InvalidPasswordError, WeakPasswordError } from '../errors'

export class Password {
  private readonly hash: string

  private constructor(hash: string) {
    this.hash = hash
  }

  static async hash(plain: string): Promise<Password> {
    if (plain.length === 0) {
      throw new InvalidPasswordError
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&,  .])[A-Za-z\d@$!%*?&,.]{8,}$/

    if (!passwordRegex.test(plain)) {
      throw new WeakPasswordError
    }

    return new Password(await argon2.hash(plain, { type: argon2.argon2id }))
  }

  static fromHash(hash: string): Password {
    return new Password(hash)
  }

  async compare(plain: string): Promise<boolean> {
    if (await argon2.verify(this.hash, plain)) {
      return true
    }

    return false
  }

  toString(): string {
    return this.hash
  }
}
