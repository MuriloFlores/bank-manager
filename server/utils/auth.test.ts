import { describe, expect, it } from 'vitest'
import { InvalidCredentialsError } from '../domain/errors'
import { requireUserId, signToken, verifyToken } from './auth'

describe('signToken / verifyToken', () => {
  it('gera um token que pode ser verificado, devolvendo o mesmo userId', async () => {
    const token = await signToken('user-123')
    const payload = await verifyToken(token)
    expect(payload.userId).toBe('user-123')
  })

  it('lança erro para um token inválido', async () => {
    await expect(verifyToken('token-invalido')).rejects.toThrow()
  })

  it('lança erro para um token expirado', async () => {
    const token = await signToken('user-123', '0s')
    await new Promise((resolve) => setTimeout(resolve, 50))
    await expect(verifyToken(token)).rejects.toThrow()
  })
})

describe('requireUserId', () => {
  it('devolve o userId para um header Authorization válido', async () => {
    const token = await signToken('user-123')
    const userId = await requireUserId(`Bearer ${token}`)
    expect(userId).toBe('user-123')
  })

  it('lança InvalidCredentialsError quando o header está ausente', async () => {
    await expect(requireUserId(undefined)).rejects.toThrow(InvalidCredentialsError)
  })

  it('lança InvalidCredentialsError quando o header não começa com Bearer', async () => {
    await expect(requireUserId('token-sem-prefixo')).rejects.toThrow(InvalidCredentialsError)
  })

  it('lança InvalidCredentialsError quando o token é inválido', async () => {
    await expect(requireUserId('Bearer token-invalido')).rejects.toThrow(InvalidCredentialsError)
  })
})
