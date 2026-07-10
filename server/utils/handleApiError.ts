import { toHttpError } from './httpError'

export function handleApiError(error: unknown): never {
  throw createError(toHttpError(error))
}
