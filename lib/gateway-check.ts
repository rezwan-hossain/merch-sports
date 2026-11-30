// lib/gateway-check.ts
//
// "Was this payment session actually paid?" — asked before the system frees
// the slot of an unpaid order that reached a payment gateway (the gateway's
// callback can be lost). Used by the background hold sweep (instrumentation.ts)
// and the admin "Release idle slots" button (app/actions/payment-issues.ts).
//
// Throws when the gateway can't be asked or gives no clear answer, which makes
// releaseExpiredHolds() skip that order — a slot is never freed on a guess.
//
// ⚠️ Not a "use server" file — called only from trusted server code.

import { prisma } from "@/lib/prisma";
import { verifyShurjoPayPayment, SP_CODE } from "@/lib/payment/shurjopay";
import { SSLCOMMERZ } from "@/lib/payment/sslcommerz/config";
import { getTransaction } from "@/lib/payment/sslcommerz/api";
import type { GatewayCheck } from "@/lib/slot-hold";

export const verifyGatewayPayment: GatewayCheck = async (sessionId) => {
  const session = await prisma.payment.findUnique({
    where: { paymentId: sessionId },
    select: { paymentGateway: true },
  });

  if (session?.paymentGateway === SSLCOMMERZ) {
    const check = await getTransaction(sessionId);
    if (check.status === "UNKNOWN") throw new Error(`SSLCommerz: ${check.error}`);
    return check.status === "PAID" ? "PAID" : "NOT_PAID";
  }

  // Everything else (including old rows with no gateway) is ShurjoPay.
  const items = await verifyShurjoPayPayment(sessionId);
  return items.some((i) => Number(i.sp_code) === SP_CODE.SUCCESS) ? "PAID" : "NOT_PAID";
};
