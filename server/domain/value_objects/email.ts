import { InvalidEmailError } from "../errors"

export class Email {
  private readonly value: string

  private constructor(value: string) {
    this.value = value
  }

  static create(raw: string): Email {
    const normalizedValue = raw.trim().toLowerCase()
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;   

    if (!emailRegex.test(normalizedValue)) {
        throw new InvalidEmailError
    }

    return new Email(normalizedValue)
  }

  toString(): string {
    return this.value
  }

  equals(other: Email): boolean {
    return this.toString() == other.toString()
  }
}
