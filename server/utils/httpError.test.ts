import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  AccountNotFoundError,
  EmailAlreadyInUseError,
  InsufficientFundsError,
  InvalidAmountError,
  InvalidCredentialsError,
  InvalidEmailError,
  InvalidPasswordError,
  SameAccountTransferError,
  WeakPasswordError,
} from '../domain/errors'
import { toHttpError } from './httpError'

describe('toHttpError', () => {
  it.each([
    [new InvalidEmailError(), 400],
    [new WeakPasswordError(), 400],
    [new InvalidPasswordError(), 400],
    [new InvalidAmountError(), 400],
    [new SameAccountTransferError(), 400],
    [new EmailAlreadyInUseError(), 409],
    [new InvalidCredentialsError(), 401],
    [new AccountNotFoundError(), 404],
    [new InsufficientFundsError(), 422],
    [new Error('erro desconhecido'), 500],
  ])('mapeia %o para statusCode %i', (error, statusCode) => {
    const httpError = toHttpError(error)
    expect(httpError.statusCode).toBe(statusCode)
  })

  it('preserva a mensagem original do erro de domínio', () => {
    const httpError = toHttpError(new InsufficientFundsError('Saldo insuficiente na conta X'))
    expect(httpError.statusMessage).toBe('Saldo insuficiente na conta X')
  })

  it('mapeia erro de validação do Zod para statusCode 400', () => {
    const result = z.object({ email: z.string().email() }).safeParse({ email: 'não-é-email' })
    expect(result.success).toBe(false)
    if (result.success) return

    const httpError = toHttpError(result.error)
    expect(httpError.statusCode).toBe(400)
  })
})
