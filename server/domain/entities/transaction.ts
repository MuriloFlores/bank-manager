import type { UUID } from "node:crypto";
import type { TransactionType } from "~/generated/prisma/enums";
import { Fee } from "../value_objects/fee";

export class Transaction {
    private readonly id: UUID
    private readonly fromAccountId: UUID
    private readonly toAccountId: UUID
    private readonly type: TransactionType
    private readonly amountCents: number
    private readonly fee: Fee
    private readonly createdAt: string

    private constructor(id: UUID, fromAccountId: UUID, toAccountId: UUID, type: TransactionType, amountCents: number, createdAt: string) {
        this.id = id
        this.fromAccountId = fromAccountId
        this.toAccountId = toAccountId
        this.type = type
        this.amountCents = amountCents
        this.fee = new Fee(amountCents, type)
        this.createdAt = createdAt
    }

    static create(fromAccountId: UUID, toAccountId: UUID, type: TransactionType, amountCents: number): Transaction {
        const id = crypto.randomUUID()
        const createdAt = new Date()
        const fee = new Fee(amountCents, type)

        return new Transaction(id, fromAccountId, toAccountId, type, amountCents, createdAt.toISOString())
    }
}