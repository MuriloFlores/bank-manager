export class InsufficientFundsError extends Error {
  constructor(message = 'Saldo insuficiente') {
    super(message)
    this.name = 'InsufficientFundsError'
  }
}
