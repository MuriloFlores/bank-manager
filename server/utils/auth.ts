import { jwtVerify, SignJWT } from 'jose'
import { InvalidCredentialsError } from '../domain/errors'

function getSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new Error('JWT_SECRET não definida — confira o .env (veja .env.example).')
  }
  return new TextEncoder().encode(secret)
}

export async function signToken(userId: string, expiresIn = '2h'): Promise<string> {
  return new SignJWT({ userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getSecret())
}

export async function verifyToken(token: string): Promise<{ userId: string }> {
  const { payload } = await jwtVerify(token, getSecret())
  return { userId: payload.userId as string }
}

export async function requireUserId(authorizationHeader: string | undefined): Promise<string> {
  if (!authorizationHeader?.startsWith('Bearer ')) {
    throw new InvalidCredentialsError('Token ausente ou mal formatado')
  }

  const token = authorizationHeader.slice('Bearer '.length)

  try {
    const payload = await verifyToken(token)
    return payload.userId
  } catch {
    throw new InvalidCredentialsError('Token inválido ou expirado')
  }
}
