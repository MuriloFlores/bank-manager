import { describe, expect, it } from 'vitest'
import { Fee } from './fee'
import { TransactionType } from '~/generated/prisma/enums'

describe('calculateFee', () => {
  it('não cobra taxa em transferências PIX', () => {
    const fee = new Fee(1000, TransactionType.PIX)

    expect(fee.calculateFee()).toBe(0)
  })

  it('cobra 1.5% de taxa em transferências TED', () => {
    const fee = new Fee(1000, TransactionType.TED)

    expect(fee.calculateFee()).toBe(15)
  })

  it('arredonda a taxa da TED para o centavo mais próximo', () => {
    const fee = new Fee(3333, TransactionType.TED)

    expect(fee.calculateFee()).toBe(50)
  })
})