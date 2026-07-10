import { describe, expect, it } from 'vitest'
import { Account } from './account'
import { InsufficientFundsError, InvalidAmountError } from '../errors'

function makeAccount(balanceCents: number): Account {
  return new Account({ id: 'acc-1', userId: 'user-1', balanceCents, pixKey: 'pix-1' })
}

describe('Account', () => {
  it('debita o valor quando há saldo suficiente', () => {
    const account = makeAccount(1000)
    account.debit(300)
    expect(account.balanceCents).toBe(700)
  })

  it('lança InsufficientFundsError quando o saldo é insuficiente', () => {
    const account = makeAccount(100)
    expect(() => account.debit(300)).toThrow(InsufficientFundsError)
  })

  it('não altera o saldo quando o débito falha', () => {
    const account = makeAccount(100)
    try {
      account.debit(300)
    } catch {
      // esperado
    }
    expect(account.balanceCents).toBe(100)
  })

  it('credita o valor somando ao saldo existente', () => {
    const account = makeAccount(1000)
    account.credit(500)
    expect(account.balanceCents).toBe(1500)
  })

  it('lança InvalidAmountError ao debitar valor zero ou negativo', () => {
    const account = makeAccount(1000)
    expect(() => account.debit(0)).toThrow(InvalidAmountError)
    expect(() => account.debit(-50)).toThrow(InvalidAmountError)
  })

  it('lança InvalidAmountError ao creditar valor zero ou negativo', () => {
    const account = makeAccount(1000)
    expect(() => account.credit(0)).toThrow(InvalidAmountError)
    expect(() => account.credit(-50)).toThrow(InvalidAmountError)
  })

  it('expõe userId e pixKey como campos somente-leitura', () => {
    const account = makeAccount(1000)
    expect(account.userId).toBe('user-1')
    expect(account.pixKey).toBe('pix-1')
  })
})
