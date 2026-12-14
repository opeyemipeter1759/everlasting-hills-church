import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type GivingRecord, type PledgePaymentMethod } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { AuthUser } from '../auth/types/auth-user';
import type { Env } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import type { ManualPayment, OwnPayment } from './leader-pledges.schema';
import { lagosToday, MONTH_RE, toKobo } from './pledge-months';

const GATEWAY_METHOD: Record<string, PledgePaymentMethod> = { paystack: 'PAYSTACK', flutterwave: 'FLUTTERWAVE', opay: 'OPAY' };

/**
 * Money received against leaders' pledges: online payments confirmed by a
 * gateway, and transfers or cash an admin records. A reference is unique, so a
 * gateway payment is written once however many times it is confirmed.
 */
@Injectable()
export class PledgePaymentsService {
  private readonly logger = new Logger(PledgePaymentsService.name);
  private readonly tenantId: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
  }

  /** Called by the payment service once a leader's pledge payment is confirmed. Safe to call again. */
  async fromGateway(record: GivingRecord): Promise<void> {
    const meta = (record.metadata ?? {}) as { pledgeId?: string; periodMonth?: string };
    if (!meta.pledgeId || !meta.periodMonth || !MONTH_RE.test(meta.periodMonth)) {
      this.logger.error(`Pledge payment ${record.reference} has no pledge or month; not credited`);
      return;
    }
    const pledge = await this.prisma.leaderPledge.findFirst({ where: { id: meta.pledgeId, tenantId: this.tenantId } });
    if (!pledge) {
      this.logger.error(`Pledge payment ${record.reference} is for a pledge that no longer exists`);
      return;
    }
    try {
      await this.prisma.leaderPledgePayment.create({
        data: {
          id: randomUUID(),
          tenantId: this.tenantId,
          pledgeId: pledge.id,
          periodMonth: meta.periodMonth,
          amountKobo: BigInt(record.amount),
          method: GATEWAY_METHOD[record.provider] ?? 'OTHER',
          reference: record.reference,
          paidAt: record.verifiedAt ?? new Date(),
        },
      });
    } catch (error) {
      if ((error as Prisma.PrismaClientKnownRequestError).code !== 'P2002') throw error;
    }
  }

  /** A transfer or cash payment an admin received. */
  async recordManual(input: ManualPayment, actor: AuthUser) {
    const pledge = await this.prisma.leaderPledge.findFirst({ where: { id: input.pledgeId, tenantId: this.tenantId } });
    if (!pledge) throw new NotFoundException('That pledge was not found');
    try {
      const row = await this.prisma.leaderPledgePayment.create({
        data: {
          id: randomUUID(),
          tenantId: this.tenantId,
          pledgeId: pledge.id,
          periodMonth: input.periodMonth,
          amountKobo: toKobo(input.amount),
          method: input.method,
          reference: input.reference,
          note: input.note,
          recordedById: actor.profileId,
          paidAt: new Date(`${input.paidAt}T12:00:00+01:00`),
        },
      });
      return { ...row, amountKobo: Number(row.amountKobo) };
    } catch (error) {
      if ((error as Prisma.PrismaClientKnownRequestError).code === 'P2002') {
        throw new BadRequestException('A payment with that reference is already recorded');
      }
      throw error;
    }
  }

  /**
   * A transfer or cash gift a leader records for themselves, on their own
   * pledge. Kept apart from an admin's entry by recordedById being the leader.
   */
  async recordOwn(pledgeId: string, input: OwnPayment, actor: AuthUser, now = new Date()) {
    if (input.paidAt > lagosToday(now)) throw new BadRequestException('The date given cannot be in the future');
    return this.recordManual({ ...input, pledgeId }, actor);
  }

  /** A leader removes a payment they recorded themselves by mistake. Nobody else's entries, and never online ones. */
  async removeOwn(pledgeId: string, id: string, actor: AuthUser) {
    const row = await this.prisma.leaderPledgePayment.findFirst({ where: { id, pledgeId, tenantId: this.tenantId, recordedById: actor.profileId } });
    if (!row) throw new NotFoundException('That payment was not found');
    return this.remove(id);
  }

  /** Corrects a mistake. Gateway payments cannot be removed here: the gateway holds the money. */
  async remove(id: string) {
    const row = await this.prisma.leaderPledgePayment.findFirst({ where: { id, tenantId: this.tenantId } });
    if (!row) throw new NotFoundException('That payment was not found');
    if (['PAYSTACK', 'FLUTTERWAVE', 'OPAY'].includes(row.method)) {
      throw new BadRequestException('Online payments cannot be removed; refund them through the gateway');
    }
    await this.prisma.leaderPledgePayment.delete({ where: { id } });
    return { id, deleted: true };
  }
}
