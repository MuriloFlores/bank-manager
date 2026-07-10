import { describe, expect, it } from 'vitest'
import { Transaction } from './transaction'
import { InvalidAmountError, SameAccountTransferError } from '../errors'

describe('Transaction', () => {
  it('cria uma transação PIX sem taxa', () => {
    const tx = Transaction.create('acc-1', 'acc-2', 'PIX', 1000)
    expect(tx.amountCents).toBe(1000)
    expect(tx.feeCents).toBe(0)
    expect(tx.fromAccountId).toBe('acc-1')
    expect(tx.toAccountId).toBe('acc-2')
  })

  it('cria uma transação TED com 1.5% de taxa', () => {
    const tx = Transaction.create('acc-1', 'acc-2', 'TED', 1000)
    expect(tx.feeCents).toBe(15)
  })

  it('gera um id e um createdAt automaticamente', () => {
    const tx = Transaction.create('acc-1', 'acc-2', 'PIX', 1000)
    expect(tx.id).toBeTruthy()
    expect(tx.createdAt).toBeInstanceOf(Date)
  })

  it('lança InvalidAmountError para valor zero ou negativo', () => {
    expect(() => Transaction.create('acc-1', 'acc-2', 'PIX', 0)).toThrow(InvalidAmountError)
    expect(() => Transaction.create('acc-1', 'acc-2', 'PIX', -100)).toThrow(InvalidAmountError)
  })

  it('lança SameAccountTransferError ao transferir para a mesma conta', () => {
    expect(() => Transaction.create('acc-1', 'acc-1', 'PIX', 1000)).toThrow(SameAccountTransferError)
  })

  it('reconstitute() recria uma transação a partir de dados persistidos, sem revalidar', () => {
    const createdAt = new Date('2026-01-01T00:00:00.000Z')
    const tx = Transaction.reconstitute({
      id: 'tx-1',
      fromAccountId: 'acc-1',
      toAccountId: 'acc-2',
      type: 'TED',
      amountCents: 1000,
      feeCents: 15,
      createdAt,
    })

    expect(tx.id).toBe('tx-1')
    expect(tx.feeCents).toBe(15)
    expect(tx.createdAt).toBe(createdAt)
  })
})
