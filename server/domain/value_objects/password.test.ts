import { describe, expect, it } from 'vitest'
import { Password } from './password'

describe('Password', () => {
  it('gera um hash diferente do texto puro', async () => {
    const plainPassword = "1BaitaSenhaForte@botafe.";
    const hashPassword = await Password.hash(plainPassword);

    expect(hashPassword.toString()).toBeTypeOf('string');
    expect(hashPassword.toString()).not.toBe(plainPassword);
  });

  it('compare() retorna true para a senha correta', async () => {
    const plainPassword = "Senhaforte123."
    const hashPassword = await Password.hash(plainPassword)

    expect(await hashPassword.compare(plainPassword)).toBe(true)
  })

  it('compare() retorna false para uma senha errada', async () => {
    const plainPassword = "Senhaforte123."
    const plainPassword2 = "SenhaForteDiferente123."
    const hashPassword = await Password.hash(plainPassword)

    expect(await hashPassword.compare(plainPassword2)).toBe(false)
  })

  it('fromHash() reconstrói sem re-hashear (compare ainda funciona)', async () => {
    const plainPassword = "Senhaforte123."
    const hashPassword = await Password.hash(plainPassword)
    const reconstructedPassword = Password.fromHash(hashPassword.toString())

    expect(await reconstructedPassword.compare(plainPassword)).toBe(true)
  })
})
