import { InsufficientFundsError, InvalidAmountError } from '../errors'

interface AccountProps {
  id: string
  userId: string
  balanceCents: number
  pixKey: string
}

export class Account {
  readonly id: string
  readonly userId: string
  readonly pixKey: string
  private _balanceCents: number

  constructor(props: AccountProps) {
    this.id = props.id
    this.userId = props.userId
    this.pixKey = props.pixKey
    this._balanceCents = props.balanceCents
  }

  get balanceCents(): number {
    return this._balanceCents
  }

  debit(amountCents: number): void {
    if (amountCents <= 0) {
      throw new InvalidAmountError()
    }
    if (this._balanceCents < amountCents) {
      throw new InsufficientFundsError()
    }
    this._balanceCents -= amountCents
  }

  credit(amountCents: number): void {
    if (amountCents <= 0) {
      throw new InvalidAmountError()
    }
    this._balanceCents += amountCents
  }
}
