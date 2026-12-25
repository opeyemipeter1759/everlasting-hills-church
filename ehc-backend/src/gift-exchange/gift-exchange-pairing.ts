import { GiftPairGroup } from '@prisma/client';

export interface GiftPairLink {
  group: GiftPairGroup;
  giverId: string;
  receiverId: string;
}

/** Members coming to the picnic are paired among themselves; everyone else in the gift exchange among themselves. */
export function groupOf(entry: { picnic: boolean }): GiftPairGroup {
  return entry.picnic ? GiftPairGroup.PICNIC : GiftPairGroup.GIFT_ONLY;
}

/** A shuffled copy (Fisher–Yates). */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * A one-way circle over the members, in random order: each buys for the next,
 * the last for the first. Everyone gives once and receives once, and nobody gets
 * themselves. A group of one cannot be paired: they come back as unpaired.
 */
export function circle(group: GiftPairGroup, memberIds: readonly string[], random: () => number = Math.random) {
  const ids = [...new Set(memberIds)];
  if (ids.length < 2) return { pairs: [] as GiftPairLink[], unpaired: ids };
  const order = shuffle(ids, random);
  const pairs = order.map((giverId, i) => ({ group, giverId, receiverId: order[(i + 1) % order.length] }));
  return { pairs, unpaired: [] as string[] };
}

/** Circles for every group from the members going: [{ memberId, picnic }]. */
export function drawPairs(entries: readonly { memberId: string; picnic: boolean }[], random: () => number = Math.random) {
  const byGroup = new Map<GiftPairGroup, string[]>();
  for (const e of entries) {
    const g = groupOf(e);
    byGroup.set(g, [...(byGroup.get(g) ?? []), e.memberId]);
  }
  const pairs: GiftPairLink[] = [];
  const unpaired: string[] = [];
  for (const [group, ids] of byGroup) {
    const res = circle(group, ids, random);
    pairs.push(...res.pairs);
    unpaired.push(...res.unpaired);
  }
  return { pairs, unpaired };
}

/**
 * Gives `giverId` a new receiver. Whoever was buying for that receiver takes the
 * giver's old receiver instead, so everyone still gives once and receives once.
 * Returns the two links that change, or an error message.
 */
export function swapReceiver(
  pairs: readonly GiftPairLink[],
  giverId: string,
  receiverId: string,
): { changes: GiftPairLink[] } | { error: string } {
  const mine = pairs.find((p) => p.giverId === giverId);
  if (!mine) return { error: 'That member is not in the draw.' };
  if (giverId === receiverId) return { error: 'A member cannot buy for themselves.' };
  if (mine.receiverId === receiverId) return { changes: [] };
  const other = pairs.find((p) => p.receiverId === receiverId);
  if (!other) return { error: 'That member is not receiving a gift in this draw.' };
  if (other.group !== mine.group) return { error: 'Both members must be in the same group (gift exchange only, or with the picnic).' };
  if (other.giverId === mine.receiverId) {
    return { error: 'That swap would leave someone buying for themselves. Pick a different member, or reshuffle the group.' };
  }
  return {
    changes: [
      { ...mine, receiverId },
      { ...other, receiverId: mine.receiverId },
    ],
  };
}

/** The pairs of one group in circle order (A→B, B→C, …), so the admin reads them as a chain. */
export function inCircleOrder<T extends { giverId: string; receiverId: string }>(pairs: readonly T[]): T[] {
  const byGiver = new Map(pairs.map((p) => [p.giverId, p]));
  const seen = new Set<string>();
  const out: T[] = [];
  for (const start of pairs) {
    let p: T | undefined = start;
    while (p && !seen.has(p.giverId)) {
      seen.add(p.giverId);
      out.push(p);
      p = byGiver.get(p.receiverId);
    }
  }
  return out;
}

/** What to change in the draw's pairs: links to delete (by giver), re-point, or create. */
export interface CircleEdit {
  deletes: string[];
  updates: { giverId: string; receiverId: string }[];
  creates: GiftPairLink[];
}

const noEdit = (): CircleEdit => ({ deletes: [], updates: [], creates: [] });

/**
 * Takes a member out of their circle: whoever bought for them now buys for the
 * person they bought for. Left with one person, that person drops out too.
 */
export function removeFromCircle(pairs: readonly GiftPairLink[], memberId: string): CircleEdit {
  const edit = noEdit();
  const mine = pairs.find((p) => p.giverId === memberId);
  if (!mine) return edit;
  edit.deletes.push(memberId);
  const giverToMe = pairs.find((p) => p.receiverId === memberId && p.giverId !== memberId);
  if (!giverToMe) return edit;
  if (giverToMe.giverId === mine.receiverId) edit.deletes.push(giverToMe.giverId);
  else edit.updates.push({ giverId: giverToMe.giverId, receiverId: mine.receiverId });
  return edit;
}

/** Puts someone new in a member's exact place: they buy for the member's receiver, and the member's giver buys for them. */
export function replaceInCircle(pairs: readonly GiftPairLink[], memberId: string, replacementId: string): CircleEdit {
  const edit = noEdit();
  const mine = pairs.find((p) => p.giverId === memberId);
  const giverToMe = pairs.find((p) => p.receiverId === memberId);
  if (!mine || !giverToMe || pairs.some((p) => p.giverId === replacementId)) return edit;
  edit.deletes.push(memberId);
  edit.updates.push({ giverId: giverToMe.giverId, receiverId: replacementId });
  edit.creates.push({ group: mine.group, giverId: replacementId, receiverId: mine.receiverId });
  return edit;
}

/**
 * Adds a member to their group's circle without disturbing the rest: one link
 * A→B becomes A→member→B. An empty group needs a partner: `lone` is someone in
 * the group who is not in the draw yet (they were alone); without one the member waits unpaired.
 */
export function insertIntoCircle(
  pairs: readonly GiftPairLink[],
  group: GiftPairGroup,
  memberId: string,
  lone: string | null,
  random: () => number = Math.random,
): CircleEdit {
  const edit = noEdit();
  const inGroup = pairs.filter((p) => p.group === group);
  if (inGroup.some((p) => p.giverId === memberId)) return edit;
  if (inGroup.length === 0) {
    if (lone && lone !== memberId) {
      edit.creates.push({ group, giverId: memberId, receiverId: lone }, { group, giverId: lone, receiverId: memberId });
    }
    return edit;
  }
  const at = inGroup[Math.floor(random() * inGroup.length)];
  edit.updates.push({ giverId: at.giverId, receiverId: memberId });
  edit.creates.push({ group, giverId: memberId, receiverId: at.receiverId });
  return edit;
}
