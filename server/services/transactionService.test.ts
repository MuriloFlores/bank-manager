import { describe, expect, it } from 'vitest'
import { calculateFee } from './transactionService'

describe('calculateFee', () => {
  it('não cobra taxa em transferências PIX', () => {
    expect(calculateFee('PIX', 1000)).toBe(0)
  })

  it('cobra 1.5% de taxa em transferências TED', () => {
    expect(calculateFee('TED',1000)).toBe(15)
  })

  it('arredonda a taxa da TED para o centavo mais próximo', () => {
    expect(calculateFee('TED', 3333)).toBe(50)
  })
})
