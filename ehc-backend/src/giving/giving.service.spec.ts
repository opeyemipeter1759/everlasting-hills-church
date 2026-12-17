import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { createHmac } from 'crypto';
import { GivingService } from './giving.service';

const record = {
  id: 'giving-1',
  tenantId: 'tenant-1',
  reference: 'ehc-ref',
  amount: 500_000,
  currency: 'NGN',
  donorName: 'Jane',
  donorEmail: 'jane@example.com',
  category: 'Tithe',
  paystackStatus: 'pending',
  provider: 'paystack',
  purpose: 'giving',
  metadata: null,
  verifiedAt: null,
  createdAt: new Date(),
};

const KEYS: Record<string, string> = {
  DEFAULT_TENANT_ID: 'tenant-1',
  PAYSTACK_SECRET_KEY: 'secret-key',
  FLUTTERWAVE_SECRET_KEY: 'flw-secret',
  FLUTTERWAVE_WEBHOOK_HASH: 'flw-hash',
  OPAY_MERCHANT_ID: 'm1',
  OPAY_PUBLIC_KEY: 'pub',
  OPAY_SECRET_KEY: 'opay-secret',
  OPAY_BASE_URL: 'https://testapi.opaycheckout.com',
  FRONTEND_URL: 'https://church.test',
};

function setup(updateCounts: number[] = [1], keys = KEYS, row: Record<string, unknown> = record) {
  const prisma = {
    givingRecord: {
      findUnique: jest.fn().mockResolvedValue(row),
      create: jest.fn().mockResolvedValue(row),
      updateMany: jest.fn().mockImplementation(() => Promise.resolve({ count: updateCounts.shift() ?? 0 })),
    },
    paystackWebhookLog: { create: jest.fn().mockResolvedValue({}) },
  };
  const mail = { dispatch: jest.fn().mockResolvedValue(undefined) };
  const config = { get: jest.fn((key: string) => keys[key]) };
  return { service: new GivingService(prisma as never, mail as never, config as never), prisma, mail };
}

function mockFetch(json: unknown, ok = true, status = 200) {
  return jest.spyOn(global, 'fetch').mockResolvedValue({ ok, status, json: jest.fn().mockResolvedValue(json) } as never);
}
const paystackOk = (data: Record<string, unknown>) => mockFetch({ status: true, data });

describe('GivingService confirmation', () => {
  afterEach(() => jest.restoreAllMocks());

  it('rejects success when the gateway amount, currency, or reference differs', async () => {
    const { service, prisma, mail } = setup();
    paystackOk({ status: 'success', reference: 'ehc-ref', amount: 499_999, currency: 'NGN' });
    await expect(service.verify('ehc-ref')).rejects.toBeInstanceOf(BadGatewayException);
    expect(prisma.givingRecord.updateMany).not.toHaveBeenCalled();
    expect(mail.dispatch).not.toHaveBeenCalled();
  });

  it('queues one receipt when verify and webhook-style confirmations race/retry', async () => {
    const { service, prisma, mail } = setup([1, 0]);
    paystackOk({ status: 'success', reference: 'ehc-ref', amount: 500_000, currency: 'NGN' });
    await service.verify('ehc-ref');
    await service.verify('ehc-ref');
    expect(prisma.givingRecord.updateMany).toHaveBeenCalledTimes(2);
    expect(mail.dispatch).toHaveBeenCalledTimes(1);
  });

  it("runs the purpose's handler on every confirmation, so a credit is never lost", async () => {
    const { service } = setup([1, 0], KEYS, { ...record, purpose: 'leader-pledge' });
    const handler = jest.fn().mockResolvedValue(undefined);
    service.onConfirmed('leader-pledge', handler);
    paystackOk({ status: 'success', reference: 'ehc-ref', amount: 500_000, currency: 'NGN' });
    await service.verify('ehc-ref');
    await service.verify('ehc-ref');
    expect(handler).toHaveBeenCalledTimes(2);
    expect(handler.mock.calls[0][0]).toMatchObject({ reference: 'ehc-ref', paystackStatus: 'success' });
  });
});

describe('gateways', () => {
  afterEach(() => jest.restoreAllMocks());

  it('offers only the gateways whose keys are set', () => {
    expect(setup().service.available().map((p) => p.id)).toEqual(['paystack', 'flutterwave', 'opay']);
    const onlyFlw = setup([1], { DEFAULT_TENANT_ID: 't', FLUTTERWAVE_SECRET_KEY: 'x' }).service;
    expect(onlyFlw.available()).toEqual([{ id: 'flutterwave', label: 'Flutterwave' }]);
  });

  it('refuses online payment when no gateway is set up', async () => {
    const { service } = setup([1], { DEFAULT_TENANT_ID: 't' });
    await expect(service.initialize({ amount: 5000, email: 'a@b.co' })).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('starts a Flutterwave checkout in naira, and records the attempt first', async () => {
    const { service, prisma } = setup();
    const fetchSpy = mockFetch({ status: 'success', data: { link: 'https://flw.test/pay' } });
    const out = await service.initialize({ amount: 5000, email: 'a@b.co', provider: 'flutterwave' });
    expect(out).toMatchObject({ authorizationUrl: 'https://flw.test/pay', provider: 'flutterwave' });
    expect(prisma.givingRecord.create.mock.calls[0][0].data).toMatchObject({ amount: 500_000, provider: 'flutterwave', purpose: 'giving' });
    expect(JSON.parse(String((fetchSpy.mock.calls[0][1] as RequestInit).body))).toMatchObject({ amount: 5000, currency: 'NGN' });
  });

  it('verifies a Flutterwave payment, converting naira to kobo', async () => {
    const { service, mail } = setup([1], KEYS, { ...record, provider: 'flutterwave' });
    mockFetch({ status: 'success', data: { status: 'successful', tx_ref: 'ehc-ref', amount: 5000, currency: 'NGN' } });
    expect(await service.verify('ehc-ref')).toMatchObject({ status: 'success' });
    expect(mail.dispatch).toHaveBeenCalledTimes(1);
  });

  it('verifies an OPay payment through its signed status API', async () => {
    const { service } = setup([1], KEYS, { ...record, provider: 'opay' });
    const fetchSpy = mockFetch({ code: '00000', data: { status: 'SUCCESS', reference: 'ehc-ref', amount: { total: 500_000, currency: 'NGN' } } });
    expect(await service.verify('ehc-ref')).toMatchObject({ status: 'success' });
    const init = fetchSpy.mock.calls[0][1] as RequestInit & { headers: Record<string, string> };
    const expected = createHmac('sha512', 'opay-secret').update(String(init.body)).digest('hex');
    expect(init.headers.Authorization).toBe(`Bearer ${expected}`);
  });

  it('ignores a webhook with a bad signature, and acts on a good one only by asking the gateway', async () => {
    const { service, prisma } = setup();
    const body = Buffer.from(JSON.stringify({ event: 'charge.success', data: { reference: 'ehc-ref' } }));
    await service.handleWebhook('paystack', body, { 'x-paystack-signature': 'forged' });
    expect(prisma.givingRecord.findUnique).not.toHaveBeenCalled();

    paystackOk({ status: 'success', reference: 'ehc-ref', amount: 500_000, currency: 'NGN' });
    const good = createHmac('sha512', 'secret-key').update(body).digest('hex');
    await service.handleWebhook('paystack', body, { 'x-paystack-signature': good });
    expect(prisma.givingRecord.updateMany).toHaveBeenCalled();
  });

  it("checks Flutterwave's verif-hash", async () => {
    const { service, prisma } = setup();
    const body = Buffer.from(JSON.stringify({ event: 'charge.completed', data: { tx_ref: 'ehc-ref' } }));
    await service.handleWebhook('flutterwave', body, { 'verif-hash': 'wrong' });
    expect(prisma.givingRecord.findUnique).not.toHaveBeenCalled();
  });
});
