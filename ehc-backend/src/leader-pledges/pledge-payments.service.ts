import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type GivingRecord, type LeaderPledge, type PledgePaymentMethod } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { AuthUser } from '../auth/types/auth-user';
import type { Env } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import type { ManualPayment, OwnPayment } from './leader-pledges.schema';
import { lagosToday, monthToCredit, MONTH_RE, toKobo, type Terms } from './pledge-months';
import { PledgeStatementStorage } from './pledge-statement.storage';

const GATEWAY_METHOD: Record<string, PledgePaymentMethod> = { paystack: 'PAYSTACK', flutterwave: 'FLUTTERWAVE', opay: 'OPAY' };
const ONLINE: string[] = ['PAYSTACK', 'FLUTTERWAVE', 'OPAY'];

/** A leader's own pledge, as mineOrThrow loads it: enough to know which month a payment counts towards. */
export type OwnPledge = Pick<LeaderPledge, 'id' | 'startMonth'> & { Revisions: Terms[]; Payments: { periodMonth: string; amountKobo: bigint }[] };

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
    private readonly statements: PledgeStatementStorage,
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
      return { id: row.id, periodMonth: row.periodMonth, amountKobo: Number(row.amountKobo), method: row.method, paidAt: row.paidAt.toISOString() };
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
   * It counts towards the oldest month still short (monthToCredit).
   */
  async recordOwn(pledge: OwnPledge, input: OwnPayment, actor: AuthUser, now = new Date()) {
    if (input.paidAt > lagosToday(now)) throw new BadRequestException('The date given cannot be in the future');
    const periodMonth = monthToCredit(pledge.startMonth, pledge.Revisions, pledge.Payments, now);
    return this.recordManual({ ...input, pledgeId: pledge.id, periodMonth }, actor);
  }

  /** A leader removes a payment they recorded themselves by mistake. Nobody else's entries, and never online ones. */
  async removeOwn(pledgeId: string, id: string, actor: AuthUser) {
    await this.ownOrThrow(pledgeId, id, actor);
    return this.remove(id);
  }

  /** Attaches a bank statement (PDF or photo) to a payment the leader recorded, replacing any earlier one. */
  async attachStatement(pledgeId: string, id: string, actor: AuthUser, file: Buffer | undefined) {
    if (!file?.length) throw new BadRequestException('Choose the statement to upload');
    const row = await this.ownOrThrow(pledgeId, id, actor);
    const key = await this.statements.put(this.tenantId, pledgeId, id, file);
    await this.prisma.leaderPledgePayment.update({ where: { id }, data: { statementPath: key } });
    await this.statements.remove(row.statementPath);
    return { id, hasStatement: true };
  }

  /** A ten-minute link to a payment's statement: the leader's own (pledgeId given), or any for an admin. */
  async statementLink(id: string, pledgeId?: string) {
    const row = await this.prisma.leaderPledgePayment.findFirst({ where: { id, tenantId: this.tenantId, ...(pledgeId ? { pledgeId } : {}) } });
    if (!row?.statementPath) throw new NotFoundException('No statement is attached to that payment');
    return { url: await this.statements.signRead(row.statementPath) };
  }

  /** Every payment on one pledge, newest first, for the admin page. */
  async forPledge(pledgeId: string) {
    const pledge = await this.prisma.leaderPledge.findFirst({ where: { id: pledgeId, tenantId: this.tenantId }, select: { id: true, profileId: true } });
    if (!pledge) throw new NotFoundException('That pledge was not found');
    const rows = await this.prisma.leaderPledgePayment.findMany({ where: { pledgeId }, orderBy: { paidAt: 'desc' } });
    return rows.map((r) => ({
      id: r.id,
      periodMonth: r.periodMonth,
      amountKobo: Number(r.amountKobo),
      method: r.method,
      reference: r.reference,
      note: r.note,
      paidAt: r.paidAt.toISOString(),
      recordedBy: ONLINE.includes(r.method) ? 'online' : r.recordedById === pledge.profileId ? 'leader' : 'admin',
      hasStatement: !!r.statementPath,
    }));
  }

  private async ownOrThrow(pledgeId: string, id: string, actor: AuthUser) {
    const row = await this.prisma.leaderPledgePayment.findFirst({ where: { id, pledgeId, tenantId: this.tenantId, recordedById: actor.profileId } });
    if (!row) throw new NotFoundException('That payment was not found');
    return row;
  }

  /** Corrects a mistake. Gateway payments cannot be removed here: the gateway holds the money. */
  async remove(id: string) {
    const row = await this.prisma.leaderPledgePayment.findFirst({ where: { id, tenantId: this.tenantId } });
    if (!row) throw new NotFoundException('That payment was not found');
    if (ONLINE.includes(row.method)) {
      throw new BadRequestException('Online payments cannot be removed; refund them through the gateway');
    }
    await this.prisma.leaderPledgePayment.delete({ where: { id } });
    await this.statements.remove(row.statementPath);
    return { id, deleted: true };
  }
}
