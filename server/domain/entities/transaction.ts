import type { TransactionType } from "~/generated/prisma/enums";
import { Fee } from "../value_objects/fee";
import { InvalidAmountError, SameAccountTransferError } from "../errors";

interface ReconstituteTransactionProps {
    id: string
    fromAccountId: string
    toAccountId: string
    type: TransactionType
    amountCents: number
    feeCents: number
    createdAt: Date
}

export class Transaction {
    readonly id: string
    readonly fromAccountId: string
    readonly toAccountId: string
    readonly type: TransactionType
    readonly amountCents: number
    readonly feeCents: number
    readonly createdAt: Date

    private constructor(
        id: string,
        fromAccountId: string,
        toAccountId: string,
        type: TransactionType,
        amountCents: number,
        feeCents: number,
        createdAt: Date,
    ) {
        this.id = id
        this.fromAccountId = fromAccountId
        this.toAccountId = toAccountId
        this.type = type
        this.amountCents = amountCents
        this.feeCents = feeCents
        this.createdAt = createdAt
    }

    static create(fromAccountId: string, toAccountId: string, type: TransactionType, amountCents: number): Transaction {
        if (amountCents <= 0) {
            throw new InvalidAmountError()
        }
        if (fromAccountId === toAccountId) {
            throw new SameAccountTransferError()
        }

        const id = crypto.randomUUID()
        const feeCents = new Fee(amountCents, type).calculateFee()
        const createdAt = new Date()

        return new Transaction(id, fromAccountId, toAccountId, type, amountCents, feeCents, createdAt)
    }

    static reconstitute(props: ReconstituteTransactionProps): Transaction {
        return new Transaction(
            props.id,
            props.fromAccountId,
            props.toAccountId,
            props.type,
            props.amountCents,
            props.feeCents,
            props.createdAt,
        )
    }
}