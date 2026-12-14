import { createHmac, timingSafeEqual } from 'crypto';
import { GatewayError, type CheckoutRequest, type PaymentProvider, type TransactionResult } from './payment-provider';

const BASE = 'https://api.paystack.co';

/** Paystack: amounts in kobo, HMAC-SHA512 webhook signature with the secret key. */
export class PaystackProvider implements PaymentProvider {
  readonly id = 'paystack' as const;

  constructor(private readonly secretKey: string | undefined) {}

  configured() {
    return Boolean(this.secretKey);
  }

  async createCheckout(req: CheckoutRequest) {
    const res = await fetch(`${BASE}/transaction/initialize`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.secretKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: req.email,
        amount: req.amountKobo,
        currency: 'NGN',
        reference: req.reference,
        callback_url: req.returnUrl,
        metadata: { name: req.name ?? null, description: req.description },
      }),
    });
    const json = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: { authorization_url?: string } } | null;
    if (!res.ok || !json?.status || !json.data?.authorization_url) {
      throw new GatewayError(`Paystack initialize failed (${res.status}): ${json?.message ?? 'unknown'}`);
    }
    return { checkoutUrl: json.data.authorization_url };
  }

  async verify(reference: string): Promise<TransactionResult> {
    const res = await fetch(`${BASE}/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${this.secretKey}` },
    });
    const json = (await res.json().catch(() => null)) as {
      status?: boolean;
      data?: { status?: string; amount?: number; currency?: string; reference?: string };
    } | null;
    if (!res.ok || !json?.status || !json.data) throw new GatewayError(`Paystack verify failed (${res.status})`);
    const d = json.data;
    return {
      status: d.status === 'success' ? 'success' : d.status === 'failed' || d.status === 'abandoned' ? 'failed' : 'pending',
      reference: d.reference ?? reference,
      amountKobo: Number.isInteger(d.amount) ? d.amount! : null,
      currency: d.currency ?? null,
    };
  }

  referenceFromWebhook(rawBody: Buffer, headers: Record<string, string | undefined>) {
    const signature = headers['x-paystack-signature'];
    if (!this.secretKey || !signature) return null;
    const expected = Buffer.from(createHmac('sha512', this.secretKey).update(rawBody).digest('hex'));
    const given = Buffer.from(signature);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    const event = parse<{ event?: string; data?: { reference?: string } }>(rawBody);
    return event?.event === 'charge.success' ? (event.data?.reference ?? null) : null;
  }
}

export function parse<T>(raw: Buffer): T | null {
  try {
    return JSON.parse(raw.toString('utf8')) as T;
  } catch {
    return null;
  }
}
