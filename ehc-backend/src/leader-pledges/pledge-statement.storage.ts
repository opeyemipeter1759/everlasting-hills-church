import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { WebSocketLikeConstructor } from '@supabase/realtime-js';
import ws from 'ws';
import type { Env } from '../config/env.validation';

export const STATEMENT_BUCKET = 'pledge-statements';
export const STATEMENT_MAX_MB = 10;
const READ_SECONDS = 10 * 60;

/** What a file really is, from its first bytes; the name and the browser's word for it are not trusted. */
export function sniffStatement(buf: Buffer): { type: string; ext: string } | null {
  if (buf.length >= 4 && buf.subarray(0, 4).toString('latin1') === '%PDF') return { type: 'application/pdf', ext: 'pdf' };
  if (buf.length >= 8 && buf[0] === 0x89 && buf.subarray(1, 4).toString('latin1') === 'PNG') return { type: 'image/png', ext: 'png' };
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' };
  if (buf.length >= 12 && buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return { type: 'image/webp', ext: 'webp' };
  return null;
}

/**
 * Bank statements leaders attach to the transfers they record. A private
 * bucket, reached with the service-role key: nothing is public, and reading
 * one is a link that lasts ten minutes. The bucket is made the first time it
 * is needed, private, with its own type and size limits.
 */
@Injectable()
export class PledgeStatementStorage {
  private readonly logger = new Logger(PledgeStatementStorage.name);
  private readonly url: string;
  private readonly key: string | undefined;
  private client: SupabaseClient | null = null;
  private ready = false;

  constructor(config: ConfigService<Env, true>) {
    this.url = config.get('SUPABASE_URL', { infer: true });
    this.key = config.get('SUPABASE_SERVICE_ROLE_KEY', { infer: true }) as string | undefined;
  }

  /** Stores the file under the church and pledge; returns its key. Refuses anything but a PDF or a photo. */
  async put(tenantId: string, pledgeId: string, paymentId: string, file: Buffer): Promise<string> {
    const kind = sniffStatement(file);
    if (!kind) throw new BadRequestException('Attach the statement as a PDF or a photo (JPEG, PNG or WebP).');
    const key = `${tenantId}/${pledgeId}/${paymentId}-${Date.now()}.${kind.ext}`;
    const { error } = await (await this.bucket()).upload(key, file, { contentType: kind.type, upsert: false });
    if (error) throw this.failure('store a statement', error);
    return key;
  }

  async signRead(key: string): Promise<string> {
    const { data, error } = await (await this.bucket()).createSignedUrl(key, READ_SECONDS);
    if (error || !data) throw this.failure('open a statement', error);
    return data.signedUrl;
  }

  /** A failure is logged, never thrown: a stray private file harms nobody. */
  async remove(key: string | null): Promise<void> {
    if (!key) return;
    try {
      const { error } = await (await this.bucket()).remove([key]);
      if (error) this.logger.warn(`Could not remove a pledge statement: ${error.message}`);
    } catch (err) {
      this.logger.warn(`Could not remove a pledge statement: ${err instanceof Error ? err.message : 'unknown error'}`);
    }
  }

  private async bucket() {
    if (!this.url || !this.key) throw new ServiceUnavailableException('Statement uploads are not set up on this server yet');
    this.client ??= createClient(this.url, this.key, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { transport: ws as unknown as WebSocketLikeConstructor },
    });
    if (!this.ready) {
      const { data } = await this.client.storage.getBucket(STATEMENT_BUCKET);
      if (!data) {
        const { error } = await this.client.storage.createBucket(STATEMENT_BUCKET, {
          public: false,
          fileSizeLimit: `${STATEMENT_MAX_MB}MB`,
          allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
        });
        if (error && !/already exists/i.test(error.message)) throw this.failure('set up statement storage', error);
      }
      this.ready = true;
    }
    return this.client.storage.from(STATEMENT_BUCKET);
  }

  private failure(what: string, error: { message: string } | null): ServiceUnavailableException {
    this.logger.error(`Could not ${what}: ${error?.message ?? 'no data'}`);
    return new ServiceUnavailableException('Statement storage is not answering. Try again in a minute.');
  }
}
