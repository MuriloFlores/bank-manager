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

export class WeakPasswordError extends Error {
  constructor(message = 'Senha fraca') {
    super(message)
    this.name = 'WeakPasswordError'
  }
}

export class InvalidPasswordError extends Error {
  constructor(message = 'Senha invalida') {
    super(message)
    this.name = 'InvalidPasswordError'
  }
}