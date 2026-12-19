/** Payment methods, shared by checkout, the table bill, the counter and reports. */
export const PAYMENT_METHODS = ["cash", "card", "jazzcash", "easypaisa", "bank"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cash: "Cash",
  card: "Card",
  jazzcash: "JazzCash",
  easypaisa: "Easypaisa",
  bank: "Bank transfer",
};

/** Paid at the table to a staff member; confirmed by staff tapping "Received". */
export const isCounterMethod = (m: PaymentMethod) => m === "cash" || m === "card";
