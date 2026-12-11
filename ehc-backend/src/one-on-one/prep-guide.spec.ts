import { buildPastoralSessionEmail } from '../notifications/templates/pastoral-session.email';
import { NotificationEvents, type SendEmailPayload } from '../notifications/notification-events';
import { OneOnOneLinksService } from './one-on-one-links.service';
import { OneOnOneNotifyService, prepSection, type NotifyBooking } from './one-on-one-notify.service';
import { PREP_GUIDE_FILENAME, prepGuidePdf, resetPrepGuideCache } from './prep-guide';

describe('one-on-one preparation template', () => {
  afterEach(() => resetPrepGuideCache());

  it('ships the Word template in the backend assets', () => {
    const pdf = prepGuidePdf();
    expect(pdf).not.toBeNull();
    expect(pdf!.subarray(0, 2).toString()).toBe('PK'); // a .docx is a zip
    expect(PREP_GUIDE_FILENAME).toMatch(/\.docx$/);
  });

  it('attaches the template to "request sent", with reassuring copy and no download link', () => {
    const s = prepSection('RECEIVED');
    expect(s?.attachments).toEqual([{ filename: PREP_GUIDE_FILENAME, content: expect.any(Buffer) }]);
    expect(s?.extra).not.toHaveProperty('link');
    const copy = s!.extra.paragraphs.join(' ');
    expect(copy).toContain('I have attached a template to help you prepare before your session');
    expect(copy).toContain('don’t need to have all the answers');
    expect(copy).not.toMatch(/fill in|N\/A|mark/i);
    expect(copy).toContain('when it is time for your one-on-one');
    expect(copy).not.toMatch(new RegExp(String.fromCharCode(0x2014)));
  });

  it('leaves the section out when the file is missing, rather than promise an attachment', () => {
    resetPrepGuideCache();
    expect(prepGuidePdf('assets/one-on-one/missing.docx')).toBeNull();
    expect(prepSection('RECEIVED')).toBeNull();
  });

  it('reminds them the day before, without attaching it again', () => {
    const s = prepSection('REMINDER_DAY');
    expect(s?.attachments).toBeUndefined();
    expect(s?.extra.heading).toBe('Before tomorrow');
    expect(s?.extra).not.toHaveProperty('link');
  });

  it('leaves every other email alone', () => {
    for (const e of ['VERIFY', 'APPROVED', 'PROPOSED', 'DECLINED', 'CANCELLED_BY_HOST', 'LAPSED', 'LINK_UPDATED', 'REMINDER_HOUR'] as const) {
      expect(prepSection(e)).toBeNull();
    }
  });

  it('renders the section in both the text and HTML of the email', () => {
    const email = buildPastoralSessionEmail({
      to: 'a@example.com',
      name: 'Ada',
      subject: 's',
      heading: 'h',
      paragraphs: ['p'],
      details: [],
      cta: { label: 'View', href: 'https://example.com/v' },
      extra: { heading: 'Prepare for your conversation', paragraphs: ['Bring <notes>.'], link: { label: 'Download', href: 'https://example.com/t.pdf' } },
      attachments: [{ filename: 'x.pdf', content: Buffer.from('%PDF') }],
      tag: 't',
    });
    expect(email.text).toContain('Prepare for your conversation');
    expect(email.text).toContain('Download: https://example.com/t.pdf');
    expect(email.html).toContain('href="https://example.com/t.pdf"');
    expect(email.html).toContain('Bring &lt;notes&gt;.');
    expect(email.attachments).toHaveLength(1);
  });

  it('sends it to visitors and members when their request is sent', async () => {
    const emit = jest.fn();
    const config = { get: (k: string) => ({ CMS_PREVIEW_SECRET: 'secret', FRONTEND_URL: 'https://site.test', DEFAULT_TENANT_ID: 't' })[k] };
    const service = new OneOnOneNotifyService(
      {} as never,
      { emit } as never,
      { dispatch: jest.fn() } as never,
      new OneOnOneLinksService(config as never),
      config as never,
    );
    const booking: NotifyBooking = {
      id: 'b1',
      hostId: 'h1',
      coHostId: null,
      hostName: 'Pastor Tunde',
      coHostName: null,
      typeName: 'Counsel',
      requesterType: 'VISITOR',
      memberProfileId: null,
      requesterName: 'Ada Obi',
      requesterEmail: 'ada@example.com',
      requesterTimezone: null,
      startsAt: new Date('2026-12-14T10:00:00Z'),
      endsAt: new Date('2026-12-14T11:00:00Z'),
      proposedStartsAt: null,
      proposedEndsAt: null,
      format: null,
      topic: null,
      meetLink: null,
    };
    await service.toRequester(booking, 'RECEIVED');
    await service.toRequester({ ...booking, requesterType: 'MEMBER', memberProfileId: 'p1' }, 'RECEIVED');
    await service.toRequester(booking, 'APPROVED');
    const sent = emit.mock.calls.filter(([name]) => name === NotificationEvents.SendEmail).map(([, p]) => p as SendEmailPayload);
    expect(sent).toHaveLength(3);
    expect(sent[0].attachments?.[0]).toMatchObject({ filename: PREP_GUIDE_FILENAME });
    expect(sent[1].attachments?.[0]).toMatchObject({ filename: PREP_GUIDE_FILENAME });
    expect(sent[0].text).toContain('Prepare for your conversation');
    expect(sent[0].text).not.toMatch(/download the template|annual-growth-template/i);
    expect(sent[0].html).not.toMatch(/annual-growth-template/i);
    expect(sent[2].attachments).toBeUndefined();
  });
});
