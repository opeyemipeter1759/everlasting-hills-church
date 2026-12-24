import type { SendEmailPayload } from '../notification-events';
import { escapeHtml, greetingHtml, greetingText, renderEmailLayout } from './layout';

interface Args {
  to: string;
  firstName: string;
  /** Who the member buys a gift for. */
  partnerName: string;
  /** The day gifts are exchanged, e.g. "Saturday, 26 December 2026". */
  dateLabel: string;
  appUrl: string;
}

/** Tells a member who they are buying for in the gift exchange. Only ever names their own partner. */
export function buildGiftPartnerEmail({ to, firstName, partnerName, dateLabel, appUrl }: Args): SendEmailPayload {
  const url = `${appUrl.replace(/\/$/, '')}/dashboard`;
  const secret = "Please bring your gift with you, and keep your partner's name a secret until then.";

  const text = [
    greetingText(firstName),
    '',
    `The gift exchange pairs are ready. You are buying a gift for: ${partnerName}`,
    '',
    `We will exchange gifts at our get-together on ${dateLabel}.`,
    '',
    secret,
    '',
    `You can also see your partner on your dashboard: ${url}`,
  ].join('\n');

  const bodyHtml = `
    ${greetingHtml(firstName)}
    <p style="margin:0 0 16px">The gift exchange pairs are ready. You are buying a gift for:</p>
    <p style="margin:0 0 20px;padding:16px;border:1px solid #E7CDD3;border-radius:10px;background:#FFF5F7;color:#87102C;font-size:18px;font-weight:700;text-align:center">${escapeHtml(partnerName)}</p>
    <p style="margin:0 0 16px">We will exchange gifts at our get-together on <strong>${escapeHtml(dateLabel)}</strong>.</p>
    <p style="margin:0 0 16px">${escapeHtml(secret)}</p>
    <p style="margin:0">You can also see your partner on your dashboard.</p>
  `;

  return {
    to,
    subject: 'Your gift exchange partner',
    text,
    html: renderEmailLayout({ heading: 'Your gift exchange partner', bodyHtml, cta: { label: 'Open my dashboard', href: url } }),
    tag: 'gift-partner',
    memberOnly: true,
  };
}
