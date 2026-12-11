import type { SendEmailPayload } from '../notification-events';
import { escapeHtml, greetingHtml, greetingText, renderEmailLayout } from './layout';

interface Args {
  to: string;
  name: string;
  subject: string;
  heading: string;
  /** Plain sentences, one paragraph each. */
  paragraphs: string[];
  /** Label/value rows, e.g. When, Where. */
  details: [string, string][];
  /** A note written by the pastor or the requester, shown quoted. */
  quote?: { label: string; text: string } | null;
  cta: { label: string; href: string };
  /** A short section after the details, e.g. the preparation template: a few sentences and, optionally, a link. */
  extra?: { heading: string; paragraphs: string[]; link?: { label: string; href: string } } | null;
  attachments?: SendEmailPayload['attachments'];
  tag: string;
}

/** Every One-on-One email: a greeting, a few sentences, the session details, one action. */
export function buildPastoralSessionEmail({ to, name, subject, heading, paragraphs, details, quote, cta, extra, attachments, tag }: Args): SendEmailPayload {
  const text = [
    greetingText(name),
    '',
    ...paragraphs.flatMap((p) => [p, '']),
    ...details.map(([label, value]) => `${label}: ${value}`),
    ...(quote ? ['', `${quote.label}:`, quote.text] : []),
    ...(extra ? ['', extra.heading, ...extra.paragraphs.flatMap((p) => [p, '']), ...(extra.link ? [`${extra.link.label}: ${extra.link.href}`] : [])] : []),
    '',
    `${cta.label}: ${cta.href}`,
  ].join('\n');

  const rows = details
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 16px 4px 0;color:#7A6A6F;white-space:nowrap;vertical-align:top">${escapeHtml(label)}</td><td style="padding:4px 0;font-weight:600">${escapeHtml(value)}</td></tr>`,
    )
    .join('');

  const bodyHtml = `
    ${greetingHtml(name)}
    ${paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`).join('')}
    <table role="presentation" style="margin:0 0 16px;border-collapse:collapse;font-size:15px">${rows}</table>
    ${
      quote
        ? `<p style="margin:0 0 6px;color:#7A6A6F;font-size:13px">${escapeHtml(quote.label)}</p><blockquote style="margin:0 0 16px;padding:10px 14px;border-left:3px solid #87102C;background:#FDF3F5">${escapeHtml(quote.text)}</blockquote>`
        : ''
    }
    ${
      extra
        ? `<div style="margin:8px 0 16px;padding:16px 18px;border-radius:10px;background:#FDF3F5">
      <p style="margin:0 0 8px;font-weight:700;color:#111">${escapeHtml(extra.heading)}</p>
      ${extra.paragraphs.map((p) => `<p style="margin:0 0 10px">${escapeHtml(p)}</p>`).join('')}
      ${extra.link ? `<p style="margin:0"><a href="${escapeHtml(extra.link.href)}" style="color:#87102C;font-weight:700">${escapeHtml(extra.link.label)}</a></p>` : ''}
    </div>`
        : ''
    }
  `;

  return { to, subject, text, html: renderEmailLayout({ heading, bodyHtml, cta }), ...(attachments?.length ? { attachments } : {}), tag };
}
