import { createHmac } from 'crypto';
import { GatewayError, type CheckoutRequest, type PaymentProvider, type TransactionResult } from './payment-provider';
import { parse } from './paystack.provider';

interface OpayKeys {
  merchantId?: string;
  publicKey?: string;
  secretKey?: string;
  baseUrl: string;
}

/**
 * OPay Checkout (cashier): amounts in kobo. A cashier is created with the
 * public key; status queries are signed with HMAC-SHA512 of the body using the
 * secret key. OPay's callback is not trusted on its own: we only take the
 * reference from it and ask OPay's status API what actually happened.
 */
export class OpayProvider implements PaymentProvider {
  readonly id = 'opay' as const;

  constructor(private readonly keys: OpayKeys) {}

  configured() {
    return Boolean(this.keys.merchantId && this.keys.publicKey && this.keys.secretKey);
  }

  private headers(auth: string) {
    return { Authorization: `Bearer ${auth}`, MerchantId: this.keys.merchantId!, 'Content-Type': 'application/json' };
  }

  async createCheckout(req: CheckoutRequest) {
    const body = {
      country: 'NG',
      reference: req.reference,
      amount: { total: req.amountKobo, currency: 'NGN' },
      returnUrl: req.returnUrl,
      cancelUrl: req.returnUrl,
      ...(req.webhookUrl ? { callbackUrl: req.webhookUrl } : {}),
      expireAt: 30,
      userInfo: { userEmail: req.email, userName: req.name ?? req.email },
      product: { name: 'Everlasting Hills Church', description: req.description },
    };
    const res = await fetch(`${this.keys.baseUrl}/api/v1/international/cashier/create`, {
      method: 'POST',
      headers: this.headers(this.keys.publicKey!),
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as { code?: string; message?: string; data?: { cashierUrl?: string } } | null;
    if (!res.ok || json?.code !== '00000' || !json.data?.cashierUrl) {
      throw new GatewayError(`OPay cashier failed (${res.status}): ${json?.message ?? 'unknown'}`);
    }
    return { checkoutUrl: json.data.cashierUrl };
  }

  async verify(reference: string): Promise<TransactionResult> {
    const body = JSON.stringify({ country: 'NG', reference });
    const signature = createHmac('sha512', this.keys.secretKey!).update(body).digest('hex');
    const res = await fetch(`${this.keys.baseUrl}/api/v1/international/cashier/status`, {
      method: 'POST',
      headers: this.headers(signature),
      body,
    });
    const json = (await res.json().catch(() => null)) as {
      code?: string;
      data?: { status?: string; reference?: string; amount?: { total?: number | string; currency?: string } };
    } | null;
    if (!res.ok || json?.code !== '00000' || !json.data) throw new GatewayError(`OPay status failed (${res.status})`);
    const d = json.data;
    const total = Number(d.amount?.total);
    return {
      status: d.status === 'SUCCESS' ? 'success' : d.status === 'FAIL' || d.status === 'CLOSE' ? 'failed' : 'pending',
      reference: d.reference ?? reference,
      amountKobo: Number.isInteger(total) ? total : null,
      currency: d.amount?.currency ?? null,
    };
  }

  /** Only the reference is read; verify() asks OPay itself, so a forged callback changes nothing. */
  referenceFromWebhook(rawBody: Buffer) {
    if (!this.configured()) return null;
    const event = parse<{ payload?: { reference?: string } }>(rawBody);
    return event?.payload?.reference ?? null;
  }
}
