import type {TransactionType} from '~/generated/prisma/enums'

const FEE_RULES: Record<TransactionType, { percentage: number }> = {
    PIX: {percentage: 0},
    TED: {percentage: 0.015},
}

export class Fee {
    private readonly amountCents: number;
    private type: TransactionType;

    constructor(amountCents: number, type: TransactionType ) {
        this.amountCents = amountCents
        this.type = type
    }

    static rateFor(type: TransactionType): number {
        return FEE_RULES[type].percentage
    }

    calculateFee(): number {
        return Math.round(this.amountCents * FEE_RULES[this.type].percentage)
    }
}
