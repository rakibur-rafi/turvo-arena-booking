import { db } from "../../config/db.ts"

export interface Payment {
    _id: string
    bookingId: string
    provider: "sslcommerz"
    providerTransactionId?: string
    status: "pending" | "paid" | "failed" | "expired" | "unmatched"
    amountMinor: Number
    currency: string
    validationReference?: string
    validatedAt?: Date
    unmatchedReason?: string
    providerOccurredAt?: Date
    createdAt: Date
    updatedAt: Date
}

export const paymentsCollection = db.collection<Payment>("payments")