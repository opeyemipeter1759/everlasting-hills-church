import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { Resend } from 'resend';
import type { Env } from '../config/env.validation';
import { NotificationEvents, type SendEmailPayload } from './notification-events';
import { PrismaService } from '../prisma/prisma.service';

/** The address for a log line, unless the mail asked for it to stay private. */
export const recipientForLog = (p: SendEmailPayload) => (p.redactRecipient ? '[private recipient]' : p.to);

/**
 * Email dispatcher. Runs out-of-band via @OnEvent — callers fire-and-forget.
 *
 * When BullMQ ships, replace @OnEvent with @Processor + the same business logic.
 * Failures are logged but never propagate back to the original request.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly fromAddress: string;
  private readonly tenantId: string;
  private resend?: Resend;

  constructor(
    config: ConfigService<Env, true>,
    private readonly prisma: PrismaService,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
    this.fromAddress = `Everlasting Hills <${config.get('RESEND_FROM', { infer: true }) ?? 'onboarding@resend.dev'}>`;
    const apiKey = config.get('RESEND_API_KEY', { infer: true });
    if (apiKey) {
      this.resend = new Resend(apiKey);
    } else {
      this.logger.warn('RESEND_API_KEY not set — email sending disabled');
    }
  }

  /**
   * In-process delivery path. Fired by EventEmitter when no Redis queue is
   * configured. Swallows failures (logged, never thrown) so it can never break
   * the request that triggered it.
   */
  @OnEvent(NotificationEvents.SendEmail, { async: true, promisify: true })
  async handleSendEmail(payload: SendEmailPayload) {
    try {
      await this.deliver(payload);
    } catch (err) {
      this.logger.error(
        `[${payload.tag}] email failed → ${recipientForLog(payload)}: ${(err as Error).message}`,
      );
    }
  }

  /**
   * Actually send the email via Resend. Shared by both the in-process
   * EventEmitter handler and the BullMQ queue processor.
   *
   * When invoked from the queue we WANT failures to throw, so BullMQ can retry.
   * The EventEmitter handler awaits this too but its surrounding wrapper treats
   * a rejection as fire-and-forget.
   */
  /** Sends one email. Answers with Resend's message id, or null when mail is off or the send was suppressed. */
  async deliver(payload: SendEmailPayload): Promise<string | null> {
    if (!this.resend) {
      this.logger.warn(
        `[${payload.tag}] dropped email to ${recipientForLog(payload)}: Resend not configured`,
      );
      return null;
    }
    if (payload.memberOnly) {
      const activeMember = await this.prisma.member.findFirst({
        where: {
          tenantId: this.tenantId,
          status: 'ACTIVE',
          email: { equals: payload.to.trim(), mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (!activeMember) {
        this.logger.debug(
          `[${payload.tag}] suppressed member email to non-active recipient ${recipientForLog(payload)}`,
        );
        return null;
      }
    }
    // Resend returns { data, error } — it does NOT throw on API-level failures
    // (e.g. unverified sender, sandbox recipient restrictions). Inspect `error`
    // explicitly, otherwise a rejected send is silently logged as "sent".
    const { data, error } = await this.resend.emails.send({
      from: this.fromAddress,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      ...(payload.html ? { html: payload.html } : {}),
      ...(payload.attachments?.length
        ? {
            attachments: payload.attachments.map((a) =>
              'content' in a ? { filename: a.filename, content: a.content } : { filename: a.filename, path: a.url },
            ),
          }
        : {}),
      ...(payload.headers ? { headers: payload.headers } : {}),
    });
    if (error) {
      throw new Error(
        `Resend rejected [${payload.tag}] → ${recipientForLog(payload)}: ${error.name ?? 'error'}: ${error.message ?? JSON.stringify(error)}`,
      );
    }
    this.logger.debug(`[${payload.tag}] email sent → ${recipientForLog(payload)} (id: ${data?.id ?? 'n/a'})`);
    return data?.id ?? null;
  }

  /**
   * Sends many different emails in one request and waits for the answer, so an
   * admin can be told whether it worked. Each batch of 100 goes out whole or not
   * at all, and repeating it with the same key within a day sends nothing twice.
   * The caller has already checked the recipients are active members.
   */
  async deliverBatch(payloads: SendEmailPayload[], idempotencyKey: string): Promise<void> {
    if (!this.resend) throw new Error('Email is not set up on this server.');
    for (let i = 0; i < payloads.length; i += 100) {
      const { error } = await this.resend.batch.send(
        payloads.slice(i, i + 100).map((p) => ({
          from: this.fromAddress,
          to: p.to,
          subject: p.subject,
          text: p.text,
          ...(p.html ? { html: p.html } : {}),
        })),
        { idempotencyKey: `${idempotencyKey}/${i / 100}` },
      );
      if (error) throw new Error(error.message);
    }
  }
}
