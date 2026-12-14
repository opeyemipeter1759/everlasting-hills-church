/** The gateways the church can take money through. */
export const PROVIDER_IDS = ['paystack', 'flutterwave', 'opay'] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  paystack: 'Paystack',
  flutterwave: 'Flutterwave',
  opay: 'OPay',
};

export interface CheckoutRequest {
  /** Our reference, unique per attempt. Every gateway echoes it back. */
  reference: string;
  amountKobo: number;
  email: string;
  name?: string | null;
  /** Where the gateway sends the person back; the reference is added to it. */
  returnUrl: string;
  /** What the payment is for, shown on the gateway's page. */
  description: string;
  /** Our webhook for this gateway, for gateways that take it per payment (OPay). */
  webhookUrl?: string;
}

/**
 * What a gateway says happened, in our terms. Amount is whole kobo so it can
 * be checked against what we asked for before anything is credited.
 */
export interface TransactionResult {
  status: 'success' | 'failed' | 'pending';
  reference: string;
  amountKobo: number | null;
  currency: string | null;
}

/**
 * One payment gateway. Each one starts a hosted checkout, and answers "did
 * this reference pay?" by asking the gateway itself: a webhook only ever tells
 * us which reference to check, it is never trusted on its own word.
 */
export interface PaymentProvider {
  readonly id: ProviderId;
  /** Whether its keys are set on this server. */
  configured(): boolean;
  createCheckout(req: CheckoutRequest): Promise<{ checkoutUrl: string }>;
  verify(reference: string): Promise<TransactionResult>;
  /**
   * Checks a webhook's signature and returns the reference it is about, or null
   * to ignore it (bad signature, or an event we do not act on).
   */
  referenceFromWebhook(rawBody: Buffer, headers: Record<string, string | undefined>): string | null;
}

/** Thrown when a gateway refuses or cannot be reached. */
export class GatewayError extends Error {}
