import { GiftPairGroup } from '@prisma/client';
import { circle, drawPairs, inCircleOrder, swapReceiver, type GiftPairLink } from './gift-exchange-pairing';

const { GIFT_ONLY, PICNIC } = GiftPairGroup;

/** Everyone gives once, receives once, never themselves, and all within one group. */
function expectValidCircle(pairs: GiftPairLink[], ids: string[]) {
  expect(pairs.map((p) => p.giverId).sort()).toEqual([...ids].sort());
  expect(pairs.map((p) => p.receiverId).sort()).toEqual([...ids].sort());
  for (const p of pairs) expect(p.giverId).not.toBe(p.receiverId);
}

describe('circle', () => {
  it.each([2, 3, 7, 50])('pairs %i members so each gives once and receives once', (n) => {
    const ids = Array.from({ length: n }, (_, i) => `m${i}`);
    for (let run = 0; run < 20; run++) expectValidCircle(circle(GIFT_ONLY, ids).pairs, ids);
  });

  it('makes one single loop, not several small ones', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    const { pairs } = circle(GIFT_ONLY, ids);
    expect(inCircleOrder(pairs)).toHaveLength(6);
    const next = new Map(pairs.map((p) => [p.giverId, p.receiverId]));
    let at = 'a';
    const visited = new Set<string>();
    while (!visited.has(at)) { visited.add(at); at = next.get(at)!; }
    expect(visited.size).toBe(6);
  });

  it('leaves a lone member unpaired', () => {
    expect(circle(PICNIC, ['solo'])).toEqual({ pairs: [], unpaired: ['solo'] });
    expect(circle(PICNIC, [])).toEqual({ pairs: [], unpaired: [] });
  });
});

describe('drawPairs', () => {
  it('pairs gift-exchange-only members together and picnic members together, never across', () => {
    const entries = [
      { memberId: 'g1', picnic: false }, { memberId: 'g2', picnic: false }, { memberId: 'g3', picnic: false },
      { memberId: 'p1', picnic: true }, { memberId: 'p2', picnic: true },
    ];
    const { pairs, unpaired } = drawPairs(entries);
    expect(unpaired).toEqual([]);
    expectValidCircle(pairs.filter((p) => p.group === GIFT_ONLY), ['g1', 'g2', 'g3']);
    expectValidCircle(pairs.filter((p) => p.group === PICNIC), ['p1', 'p2']);
    for (const p of pairs) expect(p.giverId[0]).toBe(p.receiverId[0]);
  });

  it('reports a group of one as unpaired', () => {
    const { pairs, unpaired } = drawPairs([{ memberId: 'g1', picnic: false }, { memberId: 'g2', picnic: false }, { memberId: 'p1', picnic: true }]);
    expect(pairs).toHaveLength(2);
    expect(unpaired).toEqual(['p1']);
  });
});

describe('swapReceiver', () => {
  // a→b→c→d→a
  const ring: GiftPairLink[] = [
    { group: GIFT_ONLY, giverId: 'a', receiverId: 'b' },
    { group: GIFT_ONLY, giverId: 'b', receiverId: 'c' },
    { group: GIFT_ONLY, giverId: 'c', receiverId: 'd' },
    { group: GIFT_ONLY, giverId: 'd', receiverId: 'a' },
    { group: PICNIC, giverId: 'x', receiverId: 'y' },
    { group: PICNIC, giverId: 'y', receiverId: 'x' },
  ];

  it('gives the giver the new receiver and hands their old one to whoever had that receiver', () => {
    // c bought for d; a takes d, so c takes a's old receiver, b.
    expect(swapReceiver(ring, 'a', 'd')).toEqual({ changes: [
      { group: GIFT_ONLY, giverId: 'a', receiverId: 'd' },
      { group: GIFT_ONLY, giverId: 'c', receiverId: 'b' },
    ] });
  });

  it('refuses a swap that would make someone buy for themselves', () => {
    // b buys for c; giving a "c" would hand b their own name.
    expect(swapReceiver(ring, 'a', 'c')).toEqual({ error: expect.stringMatching(/buying for themselves/) });
  });

  it('keeps everyone giving once and receiving once', () => {
    const res = swapReceiver(ring, 'a', 'd');
    if ('error' in res) throw new Error(res.error);
    const next = ring.map((p) => res.changes.find((c) => c.giverId === p.giverId) ?? p).filter((p) => p.group === GIFT_ONLY);
    expectValidCircle(next, ['a', 'b', 'c', 'd']);
  });

  it('refuses buying for yourself, across groups, and unknown members', () => {
    expect(swapReceiver(ring, 'a', 'a')).toEqual({ error: expect.stringMatching(/themselves/) });
    expect(swapReceiver(ring, 'a', 'x')).toEqual({ error: expect.stringMatching(/same group/) });
    expect(swapReceiver(ring, 'zz', 'b')).toEqual({ error: expect.stringMatching(/not in the draw/) });
    expect(swapReceiver(ring, 'a', 'zz')).toEqual({ error: expect.stringMatching(/not receiving/) });
  });

  it('does nothing when the receiver is already theirs', () => {
    expect(swapReceiver(ring, 'a', 'b')).toEqual({ changes: [] });
  });
});
