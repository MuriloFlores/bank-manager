import type {Transaction} from '~/generated/prisma/client'
import type {TransactionType} from '~/generated/prisma/enums'
import {prisma} from '../utils/prisma'
import {InsufficientFundsError} from './errors'

const FEE_RULES: Record<TransactionType, { percentage: number }> = {
    PIX: {percentage: 0},
    TED: {percentage: 0.015},
}

export function calculateFee(type: TransactionType, amountCents: number): number {
    return Math.round(amountCents * FEE_RULES[type].percentage)
}

export async function transferir(
    fromAccountId: string,
    toAccountId: string,
    amountCents: number,
    type: TransactionType,
): Promise<Transaction> {
    const transactionFee = calculateFee(type, amountCents)

    return prisma.$transaction(async (tx) => {
        await tx.account.updateMany(
            {
                where: {
                    id: fromAccountId,
                    balanceCents: {
                        gte: amountCents + transactionFee,
                    }
                },
                data: {
                    balanceCents: {
                        decrement: amountCents + transactionFee,
                    }
                }
            }).then(result => {
            if (result.count === 0) {
                throw new InsufficientFundsError();
            }
        })

        await tx.account.update({
            where: {
                id: toAccountId,
            },
            data: {balanceCents: {increment: amountCents}}
        })

        return tx.transaction.create({
            data: {fromAccountId, toAccountId, type, amountCents, feeCents: transactionFee},
        });
    })
}
