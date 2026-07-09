import { describe, expect, it } from 'vitest'
import { Email } from './email'
import { InvalidEmailError } from '../errors'

describe('Email', () => {
  it('aceita um e-mail válido e o normaliza', () => {
    const email = Email.create("          TesteDeEmail@Email.com          ")

    expect(email).toBeInstanceOf(Email)
    expect(email.toString()).toBe("testedeemail@email.com")
  })

  it('rejeita um e-mail sem @', () => {
    expect(() => Email.create("testedeemailemail.com")).toThrow(InvalidEmailError)
  })

  it('duas instâncias com o mesmo valor normalizado são equals()', () => {
    const fristEmail = Email.create("emailigual@email.com")
    const secoundEmail = Email.create("emailigual@email.com")

    expect(fristEmail.equals(secoundEmail)).toBe(true)
  })
})
