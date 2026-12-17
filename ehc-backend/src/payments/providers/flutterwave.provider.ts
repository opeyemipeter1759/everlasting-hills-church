import { timingSafeEqual } from 'crypto';
import { GatewayError, type CheckoutRequest, type PaymentProvider, type TransactionResult } from './payment-provider';
import { parse } from './paystack.provider';

const BASE = 'https://api.flutterwave.com/v3';

/**
 * Flutterwave Standard: amounts in naira (major units), a hosted payment link,
 * and webhooks signed by echoing the dashboard's "secret hash" in verif-hash.
 */
export class FlutterwaveProvider implements PaymentProvider {
  readonly id = 'flutterwave' as const;

  constructor(
    private readonly secretKey: string | undefined,
    private readonly webhookHash: string | undefined,
  ) {}

  configured() {
    return Boolean(this.secretKey);
  }

  async createCheckout(req: CheckoutRequest) {
    const res = await fetch(`${BASE}/payments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.secretKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tx_ref: req.reference,
        amount: req.amountKobo / 100,
        currency: 'NGN',
        redirect_url: req.returnUrl,
        customer: { email: req.email, name: req.name ?? undefined },
        customizations: { title: 'Everlasting Hills Church', description: req.description },
      }),
    });
    const json = (await res.json().catch(() => null)) as { status?: string; message?: string; data?: { link?: string } } | null;
    if (!res.ok || json?.status !== 'success' || !json.data?.link) {
      throw new GatewayError(`Flutterwave payment failed (${res.status}): ${json?.message ?? 'unknown'}`);
    }
    return { checkoutUrl: json.data.link };
  }

  async verify(reference: string): Promise<TransactionResult> {
    const res = await fetch(`${BASE}/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${this.secretKey}` },
    });
    const json = (await res.json().catch(() => null)) as {
      status?: string;
      data?: { status?: string; amount?: number; currency?: string; tx_ref?: string };
    } | null;
    if (res.status === 404) return { status: 'pending', reference, amountKobo: null, currency: null };
    if (!res.ok || json?.status !== 'success' || !json.data) throw new GatewayError(`Flutterwave verify failed (${res.status})`);
    const d = json.data;
    return {
      status: d.status === 'successful' ? 'success' : d.status === 'failed' || d.status === 'cancelled' ? 'failed' : 'pending',
      reference: d.tx_ref ?? reference,
      amountKobo: typeof d.amount === 'number' ? Math.round(d.amount * 100) : null,
      currency: d.currency ?? null,
    };
  }

  referenceFromWebhook(rawBody: Buffer, headers: Record<string, string | undefined>) {
    const given = headers['verif-hash'];
    if (!this.webhookHash || !given) return null;
    const a = Buffer.from(given);
    const b = Buffer.from(this.webhookHash);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const event = parse<{ event?: string; data?: { tx_ref?: string } }>(rawBody);
    return event?.event === 'charge.completed' ? (event.data?.tx_ref ?? null) : null;
  }
}
