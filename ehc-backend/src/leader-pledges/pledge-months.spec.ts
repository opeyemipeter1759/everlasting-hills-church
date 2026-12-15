import {
  addMonths,
  defaultStartMonth,
  dueDateFor,
  expectedFor,
  lagosMonth,
  lagosToday,
  monthStatus,
  monthToCredit,
  nextUnpaidMonth,
  termsFor,
  type Terms,
} from './pledge-months';
import { reminderDue } from './pledge-reminders.service';

const rev = (o: Partial<Terms>): Terms => ({
  monthlyAmountKobo: 5_000_000n,
  dueDay: 5,
  status: 'ACTIVE',
  effectiveFromMonth: '2027-01',
  createdAt: new Date('2027-01-01T00:00:00Z'),
  ...o,
});

describe('pledge months, in Lagos', () => {
  it('reads today and the month in Lagos, an hour ahead of UTC', () => {
    expect(lagosToday(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
    expect(lagosMonth(new Date('2026-12-31T22:30:00Z'))).toBe('2026-12');
    expect(addMonths('2026-12', 2)).toBe('2027-02');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
  });

  it('puts a due day that a short month lacks on its last day', () => {
    expect(dueDateFor('2027-02', 31)).toBe('2027-02-28');
    expect(dueDateFor('2028-02', 30)).toBe('2028-02-29');
    expect(dueDateFor('2027-04', 31)).toBe('2027-04-30');
    expect(dueDateFor('2027-01', 31)).toBe('2027-01-31');
    expect(dueDateFor('2027-01', 5)).toBe('2027-01-05');
  });

  it("starts a new pledge this month, or next month when this month's day has passed", () => {
    expect(defaultStartMonth(20, new Date('2027-01-10T09:00:00Z'))).toBe('2027-01');
    expect(defaultStartMonth(5, new Date('2027-01-10T09:00:00Z'))).toBe('2027-02');
    expect(defaultStartMonth(10, new Date('2027-01-10T09:00:00Z'))).toBe('2027-01');
  });
});

describe('coverage with revisions', () => {
  const revisions = [
    rev({}),
    rev({ monthlyAmountKobo: 10_000_000n, effectiveFromMonth: '2027-03' }),
    rev({ status: 'PAUSED', effectiveFromMonth: '2027-05' }),
    rev({ status: 'ACTIVE', monthlyAmountKobo: 7_500_000n, effectiveFromMonth: '2027-07' }),
  ];

  it('uses the latest terms in force for each month', () => {
    const owed = ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06', '2027-07'].map((m) => expectedFor(termsFor(revisions, m)));
    expect(owed).toEqual([0n, 5_000_000n, 5_000_000n, 10_000_000n, 10_000_000n, 0n, 0n, 7_500_000n]);
  });

  it('lets the later of two changes in the same month win', () => {
    const twice = [rev({}), rev({ monthlyAmountKobo: 1n, createdAt: new Date('2027-01-02') }), rev({ monthlyAmountKobo: 2n, createdAt: new Date('2027-01-03') })];
    expect(termsFor(twice, '2027-01')?.monthlyAmountKobo).toBe(2n);
  });

  it('applies a change from the next month with nothing paid', () => {
    const now = new Date('2027-02-10T09:00:00Z');
    expect(nextUnpaidMonth('2027-01', [], now)).toBe('2027-02');
    expect(nextUnpaidMonth('2027-01', ['2027-02'], now)).toBe('2027-03');
    expect(nextUnpaidMonth('2027-01', ['2027-02', '2027-03'], now)).toBe('2027-04');
    expect(nextUnpaidMonth('2027-06', [], now)).toBe('2027-06');
  });
});

describe('a month’s standing', () => {
  it('is Paid, Partial, Due or Overdue', () => {
    expect(monthStatus(5_000_000n, 5_000_000n, '2027-01-05', '2027-01-20')).toBe('PAID');
    expect(monthStatus(5_000_000n, 9_000_000n, '2027-01-05', '2027-01-20')).toBe('PAID');
    expect(monthStatus(5_000_000n, 1_000_000n, '2027-01-05', '2027-01-20')).toBe('PARTIAL');
    expect(monthStatus(5_000_000n, 0n, '2027-01-05', '2027-01-05')).toBe('DUE');
    expect(monthStatus(5_000_000n, 0n, '2027-01-05', '2027-01-06')).toBe('OVERDUE');
    expect(monthStatus(0n, 0n, '2027-01-05', '2027-01-06')).toBe('NONE');
  });
});

describe('reminders', () => {
  it('reminds two days before, and once from three days late, unless paid', () => {
    const due = '2027-02-28';
    expect(reminderDue('2027-02-25', due, 1n, 0n)).toBeNull();
    expect(reminderDue('2027-02-26', due, 1n, 0n)).toBe('BEFORE');
    expect(reminderDue('2027-02-28', due, 1n, 0n)).toBe('BEFORE');
    expect(reminderDue('2027-03-02', due, 1n, 0n)).toBeNull();
    expect(reminderDue('2027-03-03', due, 1n, 0n)).toBe('AFTER');
    expect(reminderDue('2027-03-11', due, 1n, 0n)).toBeNull();
    expect(reminderDue('2027-03-03', due, 1n, 1n)).toBeNull();
    expect(reminderDue('2027-02-26', due, 0n, 0n)).toBeNull();
  });
});

describe('which month a leader\'s own payment counts towards', () => {
  const revisions = [rev({ monthlyAmountKobo: 15_000_000n })];
  const pay = (periodMonth: string, amountKobo = 15_000_000n) => ({ periodMonth, amountKobo });

  it('is the first month when given before the pledge begins', () => {
    expect(monthToCredit('2027-01', revisions, [], new Date('2026-12-15T10:00:00Z'))).toBe('2027-01');
  });

  it('is the oldest month still short', () => {
    expect(monthToCredit('2027-01', revisions, [pay('2027-01'), pay('2027-02', 5_000_000n)], new Date('2027-03-10T10:00:00Z'))).toBe('2027-02');
  });

  it('moves on to the next month owed once everything so far is paid', () => {
    expect(monthToCredit('2027-01', revisions, [pay('2027-01'), pay('2027-02')], new Date('2027-02-10T10:00:00Z'))).toBe('2027-03');
  });
});

