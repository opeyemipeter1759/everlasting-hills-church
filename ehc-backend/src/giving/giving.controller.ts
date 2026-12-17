import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public.decorator';
import { PROVIDER_IDS, type ProviderId } from '../payments/providers/payment-provider';
import { GivingService } from './giving.service';
import { InitGivingDto } from './dto/init-giving.dto';

/**
 * Online giving through Paystack, Flutterwave or OPay. Each gateway's webhook
 * has its own path; the bare /giving/webhook stays Paystack's, as configured
 * on its dashboard.
 */
@ApiTags('giving')
@Controller('giving')
export class GivingController {
  constructor(private readonly giving: GivingService) {}

  @Public()
  @Get('providers')
  @ApiOperation({ summary: 'The payment gateways available on this server' })
  providers() {
    return this.giving.available();
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('initialize')
  @ApiOperation({ summary: 'Start an online gift (returns the gateway checkout URL)' })
  async initialize(@Body() body: InitGivingDto) {
    return this.giving.initialize(body);
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('verify/:reference')
  @ApiOperation({ summary: 'Verify a payment by reference, with whichever gateway took it' })
  async verify(@Param('reference') reference: string) {
    return this.giving.verify(reference);
  }

  @Public()
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Paystack webhook (HMAC-verified)' })
  async webhook(@Req() req: RawBodyRequest<Request>) {
    return this.giving.handleWebhook('paystack', rawBody(req), headersOf(req));
  }

  @Public()
  @Post('webhook/:provider')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'A gateway webhook: paystack, flutterwave or opay' })
  async providerWebhook(@Param('provider') provider: string, @Req() req: RawBodyRequest<Request>) {
    if (!(PROVIDER_IDS as readonly string[]).includes(provider)) throw new BadRequestException('Unknown gateway');
    return this.giving.handleWebhook(provider as ProviderId, rawBody(req), headersOf(req));
  }
}

// rawBody is populated because the app is created with { rawBody: true }.
function rawBody(req: RawBodyRequest<Request>): Buffer {
  return req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
}

function headersOf(req: Request): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(req.headers)) out[k.toLowerCase()] = Array.isArray(v) ? v[0] : v;
  return out;
}
