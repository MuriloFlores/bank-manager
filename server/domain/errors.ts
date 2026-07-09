export class InsufficientFundsError extends Error {
  constructor(message = 'Saldo insuficiente') {
    super(message)
    this.name = 'InsufficientFundsError'
  }
}

export class InvalidEmailError extends Error {
  constructor(message = 'Email invalido') {
    super(message)
    this.name = 'InvalidEmailError'
  }
}