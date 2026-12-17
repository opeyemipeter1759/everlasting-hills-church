import type { SendEmailPayload } from '../notification-events';
import { escapeHtml, greetingHtml, greetingText, renderEmailLayout } from './layout';

export interface CheckUpPersonLine {
  name: string;
  /** "Member", "Worker", "First-timer". */
  group: string;
  phone: string | null;
}

interface Args {
  to: string;
  firstName: string;
  people: CheckUpPersonLine[];
  /** The month the round is for, e.g. "January 2027". */
  month: string;
  appUrl: string;
  /** True when this is one person added to an approved round, not the round's full list. */
  addition?: boolean;
}

/** Tells a leader who they are checking up on, with phone numbers so they can call straight away. */
export function buildCheckUpAssignedEmail({ to, firstName, people, month, appUrl, addition = false }: Args): SendEmailPayload {
  const url = `${appUrl.replace(/\/$/, '')}/dashboard/check-ups`;
  const n = people.length;
  const intro = addition
    ? `${n === 1 ? 'Someone has' : `${n} people have`} been added to the people you are checking up on in ${month}:`
    : `In ${month}, you have been asked to check up on ${n === 1 ? 'this person' : `these ${n} people`}:`;

  const text = [
    greetingText(firstName),
    '',
    intro,
    '',
    ...people.map((p) => `• ${p.name} (${p.group})${p.phone ? `: ${p.phone}` : ''}`),
    '',
    'Call, text or visit them, then send your feedback on each one:',
    url,
  ].join('\n');

  const rows = people
    .map(
      (p) => `
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #f0e6e8"><strong>${escapeHtml(p.name)}</strong><br>
            <span style="color:#8a7e80;font-size:13px">${escapeHtml(p.group)}</span></td>
          <td style="padding:8px 0;border-bottom:1px solid #f0e6e8;text-align:right;white-space:nowrap">${p.phone ? escapeHtml(p.phone) : '<span style="color:#8a7e80">No phone</span>'}</td>
        </tr>`,
    )
    .join('');

  const bodyHtml = `
    ${greetingHtml(firstName)}
    <p style="margin:0 0 16px">${escapeHtml(intro)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;border-collapse:collapse">${rows}</table>
    <p style="margin:0 0 16px">Call, text or visit them, then send your feedback on each one.</p>
  `;

  return {
    to,
    subject: addition ? `Someone new to check up on in ${month}` : `Your check-ups for ${month}: ${n} ${n === 1 ? 'person' : 'people'}`,
    text,
    html: renderEmailLayout({ heading: `People to check up on in ${month}`, bodyHtml, cta: { label: 'Send feedback', href: url } }),
    tag: 'check-up-assigned',
    memberOnly: true,
  };
}
