/**
 * The church's Building Project account. Pledges to the Building Project,
 * members' and leaders' alike, are remitted here, and it is the "Building /
 * Project" line on the giving page. The frontend repeats it as PROJECT_ACCOUNT
 * in lib/api/pledges.ts; change both together.
 */
export const PROJECT_ACCOUNT = {
  bank: 'Globus Bank',
  accountName: 'EVERLASTING HEIGHTS MINISTRIES',
  accountNumber: '2007060223',
  purpose: 'Building / Project',
} as const;

/** The account as plain-text email lines. */
export function projectAccountLines(): string[] {
  const { bank, accountName, accountNumber, purpose } = PROJECT_ACCOUNT;
  return ['Account to remit to:', `  ${bank} (${purpose})`, `  ${accountNumber}`, `  ${accountName}`];
}
