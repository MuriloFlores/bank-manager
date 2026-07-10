import { ZodError } from 'zod'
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

interface HttpError {
  statusCode: number
  statusMessage: string
}

export function toHttpError(error: unknown): HttpError {
  const message = error instanceof Error ? error.message : 'Erro interno'

  if (error instanceof ZodError) {
    return { statusCode: 400, statusMessage: error.issues[0]?.message ?? 'Dados inválidos' }
  }

  if (
    error instanceof InvalidEmailError ||
    error instanceof WeakPasswordError ||
    error instanceof InvalidPasswordError ||
    error instanceof InvalidAmountError ||
    error instanceof SameAccountTransferError
  ) {
    return { statusCode: 400, statusMessage: message }
  }

  if (error instanceof InvalidCredentialsError) {
    return { statusCode: 401, statusMessage: message }
  }

  if (error instanceof AccountNotFoundError) {
    return { statusCode: 404, statusMessage: message }
  }

  if (error instanceof EmailAlreadyInUseError) {
    return { statusCode: 409, statusMessage: message }
  }

  if (error instanceof InsufficientFundsError) {
    return { statusCode: 422, statusMessage: message }
  }

  return { statusCode: 500, statusMessage: message }
}
