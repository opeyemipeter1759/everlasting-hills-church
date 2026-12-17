import type { SendEmailPayload } from '../notification-events';
import { PROJECT_ACCOUNT, projectAccountLines } from '../../common/project-account';
import { escapeHtml, renderEmailLayout } from './layout';

interface Args {
  to: string;
  firstName: string;
  campaign: string;
  /** Still to give for the month, in naira. */
  amount: number;
  /** "5 January 2027" */
  dueDate: string;
  kind: 'BEFORE' | 'AFTER';
  link: string;
}

const naira = (n: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);

/**
 * A leader's monthly pledge reminder: two days before it falls due, and once
 * three days after if it has not come in. Warm, never a demand. No em dashes.
 */
export function buildLeaderPledgeReminderEmail(a: Args): SendEmailPayload {
  const money = naira(a.amount);
  const before = a.kind === 'BEFORE';
  const subject = before ? `Your ${a.campaign} pledge is due on ${a.dueDate}` : `A gentle reminder about your ${a.campaign} pledge`;
  const paragraphs = before
    ? [
        `This is a friendly reminder that your monthly pledge of ${money} towards the ${a.campaign} falls due on ${a.dueDate}.`,
        'Thank you for leading by example. Every gift brings us closer to what God has put in our hearts to build.',
      ]
    : [
        `We have not yet seen your pledge of ${money} towards the ${a.campaign}, which fell due on ${a.dueDate}. If you have already given, thank you, and please ignore this note.`,
        'If something has changed, you can update or pause your pledge from your dashboard at any time. We are grateful for you.',
      ];
  const text = [
    `Dear ${a.firstName},`,
    '',
    ...paragraphs.flatMap((p) => [p, '']),
    'Give online from your dashboard, or pay by transfer into the Building Project account and record it there.',
    '',
    ...projectAccountLines(),
    '',
    `Give or view your pledge: ${a.link}`,
    '',
    'With gratitude,',
    'Everlasting Hills Church',
  ].join('\n');
  const html = renderEmailLayout({
    heading: `Dear ${escapeHtml(a.firstName)},`,
    bodyHtml:
      paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`).join('') +
      `<p style="margin:0 0 6px">Give online from your dashboard, or pay by transfer into the Building Project account and record it there:</p>` +
      `<p style="margin:0 0 16px;padding:12px 14px;border-radius:10px;background:#fff3e1;color:#261015">` +
      `<strong>${escapeHtml(PROJECT_ACCOUNT.bank)}</strong> (${escapeHtml(PROJECT_ACCOUNT.purpose)})<br>` +
      `<strong style="font-size:18px;letter-spacing:1px">${escapeHtml(PROJECT_ACCOUNT.accountNumber)}</strong><br>` +
      `${escapeHtml(PROJECT_ACCOUNT.accountName)}</p>`,
    cta: { label: before ? 'Give now' : 'View my pledge', href: a.link },
  });
  return { to: a.to, subject, text, html, tag: `leader-pledge-reminder-${a.kind.toLowerCase()}` };
}
