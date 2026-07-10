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

export class InvalidAmountError extends Error {
  constructor(message = 'O valor precisa ser maior que zero') {
    super(message)
    this.name = 'InvalidAmountError'
  }
}

export class SameAccountTransferError extends Error {
  constructor(message = 'Não é possível transferir para a mesma conta') {
    super(message)
    this.name = 'SameAccountTransferError'
  }
}

export class AccountNotFoundError extends Error {
  constructor(message = 'Conta não encontrada') {
    super(message)
    this.name = 'AccountNotFoundError'
  }
}

export class EmailAlreadyInUseError extends Error {
  constructor(message = 'Email já está em uso') {
    super(message)
    this.name = 'EmailAlreadyInUseError'
  }
}

export class InvalidCredentialsError extends Error {
  constructor(message = 'Email ou senha inválidos') {
    super(message)
    this.name = 'InvalidCredentialsError'
  }
}