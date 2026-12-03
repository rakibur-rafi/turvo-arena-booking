import { paymentsCollection, type Payment } from "./payment.model.ts";

const loadPayments = async (): Promise<Payment[]> => {
    const payments= await paymentsCollection.find({}).toArray();
    return payments;
}

export default {
    loadPayments
}