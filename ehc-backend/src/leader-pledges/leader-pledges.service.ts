import { ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type FormSubmission } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { AuthUser } from '../auth/types/auth-user';
import type { Env } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import type { SavePledge } from './leader-pledges.schema';

/** Stored as a form submission, like the Sound & Media pledges, so it needs no table of its own. */
export const BUILDING_PLEDGE_TYPE = 'leader-pledge:building';

interface StoredPledge {
  profileId: string;
  name: string;
  email: string;
  /** The leader's highest role when they last saved, for the Super Admin's list. */
  role: string | null;
  amount: number;
  note: string | null;
  completeBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type LeaderPledgeView = StoredPledge & { id: string };

/**
 * Leaders' commitments to the building project. One per leader: saving again
 * changes it. Only the Super Admin sees everyone's.
 */
@Injectable()
export class LeaderPledgesService {
  private readonly tenantId: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
  }

  async mine(actor: AuthUser): Promise<LeaderPledgeView | null> {
    const row = await this.find(this.profileOrThrow(actor));
    return row ? present(row) : null;
  }

  async save(actor: AuthUser, input: SavePledge): Promise<LeaderPledgeView> {
    const profileId = this.profileOrThrow(actor);
    const [existing, member] = await Promise.all([
      this.find(profileId),
      this.prisma.member.findFirst({ where: { profileId }, select: { firstName: true, lastName: true } }),
    ]);
    const previous = existing?.data as Partial<StoredPledge> | undefined;
    const now = new Date().toISOString();
    const name = [member?.firstName, member?.lastName].filter(Boolean).join(' ').trim();
    const stored: StoredPledge = {
      profileId,
      name: name || previous?.name || actor.email,
      email: actor.email.toLowerCase(),
      role: actor.role ?? null,
      amount: input.amount,
      note: input.note,
      completeBy: input.completeBy,
      // Changing a pledge keeps the day it was first made.
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    };
    const data = stored as unknown as Prisma.InputJsonValue;
    const row = existing
      ? await this.prisma.formSubmission.update({ where: { id: existing.id }, data: { data } })
      : await this.prisma.formSubmission.create({
          data: { id: randomUUID(), tenantId: this.tenantId, type: BUILDING_PLEDGE_TYPE, data },
        });
    return present(row);
  }

  /** Everyone who pledged, largest first, with the total. */
  async list() {
    const rows = await this.prisma.formSubmission.findMany({
      where: { tenantId: this.tenantId, type: BUILDING_PLEDGE_TYPE },
      orderBy: { submittedAt: 'desc' },
    });
    const pledges = rows.map(present).sort((a, b) => b.amount - a.amount);
    return {
      totals: { pledges: pledges.length, amount: pledges.reduce((sum, p) => sum + p.amount, 0) },
      pledges,
    };
  }

  private find(profileId: string) {
    return this.prisma.formSubmission.findFirst({
      where: { tenantId: this.tenantId, type: BUILDING_PLEDGE_TYPE, data: { path: ['profileId'], equals: profileId } },
    });
  }

  private profileOrThrow(actor: AuthUser): string {
    if (!actor.profileId) throw new ForbiddenException('No profile linked to this account');
    return actor.profileId;
  }
}

function present(row: FormSubmission): LeaderPledgeView {
  const d = row.data as unknown as StoredPledge;
  return {
    id: row.id,
    profileId: d.profileId,
    name: d.name,
    email: d.email,
    role: d.role ?? null,
    amount: d.amount,
    note: d.note ?? null,
    completeBy: d.completeBy ?? null,
    createdAt: d.createdAt ?? row.submittedAt.toISOString(),
    updatedAt: d.updatedAt ?? row.submittedAt.toISOString(),
  };
}
