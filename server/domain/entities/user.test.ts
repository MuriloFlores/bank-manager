import { describe, expect, it } from 'vitest'
import { User } from './user'
import { InvalidEmailError, WeakPasswordError } from '../errors'

describe('User', () => {
  it('create() gera um usuário válido a partir de dados crus', async () => {
    const user = await User.create('Ana', 'ana@teste.com', 'SenhaForte123.')

    expect(user.getEmail().toString()).toBe("ana@teste.com")
    expect(user.getId()).toBeTypeOf('string')
    expect(user.getName()).toBe('Ana')
  })

  it('create() propaga InvalidEmailError pra e-mail inválido', async () => {
    await expect(User.create('Ana', 'errado', 'SenhaForte123.')).rejects.toThrow(InvalidEmailError)
  })

  it('create() propaga WeakPasswordError pra senha fraca', async () => {
    await expect(User.create('Ana', 'ana@teste.com', 'fraquin')).rejects.toThrow(WeakPasswordError)
  })

  it('reconstitute() não re-hasheia a senha (o hash persistido continua batendo)', async () => {
    const user = await User.create('Ana', 'ana@teste.com', 'SenhaForte123.')
    const recUser = User.reconstitute({
      id: user.getId(),
      name: "novoUser",
      email: user.getEmail().toString(),
      passwordHash: user.getPasswordHash(),
    })

    expect(user.getPasswordHash() === recUser.getPasswordHash()).toBe(true)
  })

  it('verifyPassword() retorna true para a senha correta e false para a errada', async () => {
    const user = await User.create('Ana', 'ana@teste.com', 'SenhaForte123.')

    expect(await user.verifyPassword('SenhaForte123.')).toBe(true)
    expect(await user.verifyPassword('SenhaErrada123.')).toBe(false)
  })
})
