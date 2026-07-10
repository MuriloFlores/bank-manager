import { Email } from '../value_objects/email'
import { Password } from '../value_objects/password'

interface ReconstituteUserProps {
  id: string
  name: string
  email: string
  passwordHash: string
}

export class User {
  private readonly id: string
  private readonly name: string
  private readonly email: Email
  private readonly password: Password

  private constructor(id: string, name: string, email: Email, password: Password) {
    this.id = id
    this.name = name
    this.email = email
    this.password = password
  }

  static async create(name: string, email: string, plainPassword: string): Promise<User> {
    const id = crypto.randomUUID()
    const validatedEmail = Email.create(email)
    const hashedPassword = await Password.hash(plainPassword)

    return new User(id, name, validatedEmail, hashedPassword)
  }

  static reconstitute(props: ReconstituteUserProps): User {
    const email = Email.create(props.email)
    const password = Password.fromHash(props.passwordHash)

    return new User(props.id, props.name, email, password)
  }

  getId(): string {
    return this.id
  }

  getName(): string {
    return this.name
  }

  getEmail(): Email {
    return this.email
  }

  getPasswordHash(): string {
    return this.password.toString()
  }

  verifyPassword(plain: string): Promise<boolean> {
    return this.password.compare(plain)
  }
}
