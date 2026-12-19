import "server-only";

/**
 * The online payment gateway (JazzCash / Easypaisa / bank via Raast / card).
 *
 * Today only a DEMO gateway exists: the guest's phone shows a fake "approve in
 * your JazzCash app" step. Turn it on with PAYMENT_GATEWAY=demo (local only).
 * When a real merchant account is ready, its server-to-server confirmation
 * (webhook) calls settlePayment() from lib/billing.ts, and nothing else changes.
 * Without a gateway, guests can only pay cash or card to a waiter.
 */
export type Gateway = "demo";

export function activeGateway(): Gateway | null {
  return process.env.PAYMENT_GATEWAY === "demo" ? "demo" : null;
}
