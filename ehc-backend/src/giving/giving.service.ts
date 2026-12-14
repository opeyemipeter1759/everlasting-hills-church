import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type GivingRecord } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { Env } from '../config/env.validation';
import { MailDispatcher } from '../jobs/mail-dispatcher';
import { buildGivingReceiptEmail } from '../notifications/templates/giving-receipt.email';
import { PrismaService } from '../prisma/prisma.service';
import { FlutterwaveProvider } from '../payments/providers/flutterwave.provider';
import { OpayProvider } from '../payments/providers/opay.provider';
import {
  PROVIDER_IDS,
  PROVIDER_LABELS,
  type PaymentProvider,
  type ProviderId,
  type TransactionResult,
} from '../payments/providers/payment-provider';
import { PaystackProvider } from '../payments/providers/paystack.provider';
import { InitGivingDto } from './dto/init-giving.dto';

export interface StartPayment {
  provider?: ProviderId;
  /** "giving" for the Give page; other features register their own purpose. */
  purpose: string;
  amountKobo: number;
  email: string;
  name?: string | null;
  category?: string | null;
  description: string;
  metadata?: Record<string, unknown>;
}

/** Runs after a payment for its purpose is confirmed. Must be idempotent: it can run more than once per reference. */
export type ConfirmedHandler = (record: GivingRecord) => Promise<void>;

/**
 * Every online payment the church takes, whichever gateway: Paystack,
 * Flutterwave or OPay. One ledger (GivingRecord) holds each attempt; a payment
 * is confirmed only after asking the gateway itself and checking the amount
 * and currency match what was asked. Features that take money (the Give page,
 * leaders' pledges) start payments here and register a handler for their
 * purpose, which runs once the money is confirmed.
 */
@Injectable()
export class GivingService {
  private readonly logger = new Logger(GivingService.name);
  private readonly tenantId: string;
  private readonly frontendUrl: string;
  private readonly publicApiUrl?: string;
  private readonly providers: Record<ProviderId, PaymentProvider>;
  private readonly handlers = new Map<string, ConfirmedHandler>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailDispatcher,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
    this.frontendUrl = config.get('FRONTEND_URL', { infer: true })?.replace(/\/$/, '') ?? 'http://localhost:3000';
    this.publicApiUrl = config.get('PUBLIC_API_URL', { infer: true })?.replace(/\/$/, '');
    this.providers = {
      paystack: new PaystackProvider(config.get('PAYSTACK_SECRET_KEY', { infer: true })),
      flutterwave: new FlutterwaveProvider(
        config.get('FLUTTERWAVE_SECRET_KEY', { infer: true }),
        config.get('FLUTTERWAVE_WEBHOOK_HASH', { infer: true }),
      ),
      opay: new OpayProvider({
        merchantId: config.get('OPAY_MERCHANT_ID', { infer: true }),
        publicKey: config.get('OPAY_PUBLIC_KEY', { infer: true }),
        secretKey: config.get('OPAY_SECRET_KEY', { infer: true }),
        baseUrl: (config.get('OPAY_BASE_URL', { infer: true }) ?? 'https://liveapi.opaycheckout.com').replace(/\/$/, ''),
      }),
    };
  }

  /** Lets a feature act on its confirmed payments, e.g. credit a leader's pledge. */
  onConfirmed(purpose: string, handler: ConfirmedHandler) {
    this.handlers.set(purpose, handler);
  }

  /** The gateways set up on this server, in the order they are offered. */
  available() {
    return PROVIDER_IDS.filter((id) => this.providers[id].configured()).map((id) => ({ id, label: PROVIDER_LABELS[id] }));
  }

  private providerFor(id: ProviderId | undefined): PaymentProvider {
    const chosen = id ?? this.available()[0]?.id;
    if (!chosen) {
      throw new ServiceUnavailableException('Online giving is not configured. Please use bank transfer or try again later.');
    }
    const provider = this.providers[chosen];
    if (!provider) throw new BadRequestException('Choose Paystack, Flutterwave or OPay');
    if (!provider.configured()) {
      throw new ServiceUnavailableException(`${PROVIDER_LABELS[chosen]} is not available right now. Please choose another option.`);
    }
    return provider;
  }

  /** The Give page. */
  async initialize(dto: InitGivingDto) {
    return this.start({
      provider: dto.provider,
      purpose: 'giving',
      amountKobo: Math.round(dto.amount * 100),
      email: dto.email,
      name: dto.name,
      category: dto.category,
      description: dto.category ? `${dto.category}, Everlasting Hills Church` : 'Giving, Everlasting Hills Church',
    });
  }

  async start(p: StartPayment) {
    const provider = this.providerFor(p.provider);
    const reference = `ehc-${Date.now()}-${randomUUID().slice(0, 8)}`;
    // Recorded before the checkout, so a webhook that arrives first still finds it.
    await this.prisma.givingRecord.create({
      data: {
        id: randomUUID(),
        tenantId: this.tenantId,
        reference,
        amount: p.amountKobo,
        currency: 'NGN',
        donorName: p.name ?? null,
        donorEmail: p.email,
        category: p.category ?? null,
        paystackStatus: 'pending',
        provider: provider.id,
        purpose: p.purpose,
        metadata: (p.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
    try {
      const { checkoutUrl } = await provider.createCheckout({
        reference,
        amountKobo: p.amountKobo,
        email: p.email,
        name: p.name,
        description: p.description,
        returnUrl: `${this.frontendUrl}/give/callback?reference=${encodeURIComponent(reference)}`,
        webhookUrl: this.publicApiUrl ? `${this.publicApiUrl}/giving/webhook/${provider.id}` : undefined,
      });
      return { authorizationUrl: checkoutUrl, reference, provider: provider.id };
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : String(error));
      await this.prisma.givingRecord.updateMany({ where: { reference }, data: { paystackStatus: 'failed' } });
      throw new BadGatewayException('Could not start the payment. Please try again or choose another option.');
    }
  }

  async verify(reference: string) {
    const record = await this.prisma.givingRecord.findUnique({ where: { reference } });
    if (!record || record.tenantId !== this.tenantId) throw new BadRequestException('We could not find that payment.');
    const provider = this.providerFor(record.provider as ProviderId);
    let result: TransactionResult;
    try {
      result = await provider.verify(reference);
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : String(error));
      throw new BadGatewayException('Could not verify the payment.');
    }
    const status = await this.confirm(record, result);
    return { reference, status, purpose: record.purpose };
  }

  /**
   * A gateway's webhook. Its signature is checked, but it is only used to learn
   * which reference to check: the outcome always comes from asking the gateway.
   */
  async handleWebhook(providerId: ProviderId, rawBody: Buffer, headers: Record<string, string | undefined>) {
    const provider = this.providers[providerId];
    if (!provider?.configured()) return { ok: false };
    const reference = provider.referenceFromWebhook(rawBody, headers);
    if (!reference) {
      this.logger.warn(`Ignored ${providerId} webhook: bad signature or not a payment event`);
      return { ok: true };
    }
    const record = await this.prisma.givingRecord.findUnique({ where: { reference } });
    if (!record || record.tenantId !== this.tenantId) return { ok: true };
    await this.confirm(record, await provider.verify(reference));
    try {
      await this.prisma.paystackWebhookLog.create({
        data: {
          id: randomUUID(),
          tenantId: this.tenantId,
          event: `${providerId}:payment`,
          reference,
          payload: JSON.parse(rawBody.toString('utf8') || '{}') as Prisma.InputJsonValue,
        },
      });
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') this.logger.warn(`Webhook log for ${reference} not written`);
    }
    return { ok: true };
  }

  async listForEmail(email: string | null) {
    if (!email) return [];
    const records = await this.prisma.givingRecord.findMany({
      where: { tenantId: this.tenantId, donorEmail: email },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { reference: true, amount: true, currency: true, category: true, paystackStatus: true, provider: true, createdAt: true, verifiedAt: true },
    });
    return records.map((record) => ({ ...record, amountNaira: Math.round(record.amount / 100) }));
  }

  /** Applies a gateway's answer. Returns the stored status. */
  private async confirm(record: GivingRecord, tx: TransactionResult): Promise<string> {
    if (tx.status === 'pending') return record.paystackStatus;
    if (tx.status === 'success') {
      const matches =
        tx.reference === record.reference &&
        tx.amountKobo === record.amount &&
        (tx.currency ?? '').toUpperCase() === record.currency.toUpperCase();
      if (!matches) {
        this.logger.error(`Rejected mismatched ${record.provider} confirmation for ${record.reference}`);
        throw new BadGatewayException('Verified payment details did not match the payment we started.');
      }
    }
    const verifiedAt = tx.status === 'success' ? new Date() : record.verifiedAt;
    const won = await this.prisma.givingRecord.updateMany({
      where: { id: record.id, tenantId: this.tenantId, paystackStatus: { not: 'success' } },
      data: { paystackStatus: tx.status, verifiedAt },
    });
    if (tx.status !== 'success' && record.paystackStatus !== 'success') return tx.status;
    if (record.paystackStatus === 'success' || tx.status === 'success') {
      // The purpose's handler is idempotent, so it runs on every confirmation:
      // a crash after the status changed cannot lose the credit.
      await this.handlers.get(record.purpose)?.({ ...record, paystackStatus: 'success', verifiedAt });
    }
    // Exactly one process wins the transition and therefore sends the receipt.
    if (won.count === 1 && record.donorEmail) {
      await this.mail.dispatch(
        buildGivingReceiptEmail({
          donorName: record.donorName,
          email: record.donorEmail,
          amount: Math.round(record.amount / 100),
          currency: record.currency,
          reference: record.reference,
          category: record.category,
          date: verifiedAt ?? new Date(),
        }),
      );
      this.logger.log(`${record.provider} payment confirmed and receipt queued for ${record.reference}`);
    }
    return 'success';
  }
}
