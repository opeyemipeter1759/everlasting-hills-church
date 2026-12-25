import type { GiftDraw, GiftMemberChange, GiftPairGroup } from "@/lib/api/gift-exchange-draw";
import type { GiftPerson } from "./GiftMemberSearch";

/** What a change will do, in words, before the admin confirms it. */
export default function GiftChangePreview({ action, from, to, member, replacement, emailing }: {
  action: GiftMemberChange["action"];
  from: GiftDraw["groups"][number];
  to?: GiftPairGroup;
  member: GiftPerson;
  replacement: GiftPerson | null;
  /** Partners were already emailed, so whoever changes will be too. */
  emailing: boolean;
}) {
  const before = from.pairs.find((p) => p.receiverId === member.id)?.giverName;
  const after = from.pairs.find((p) => p.giverId === member.id)?.receiverName;
  const who = action === "remove" ? `${before} will` : action === "replace" ? `${before} and ${replacement?.name} will both` : "All three will";
  return (
    <div className="space-y-1 text-sm text-gray-700 dark:text-white/75">
      {action === "replace" ? (
        <p><strong>{before}</strong> will buy for <strong>{replacement?.name}</strong>, and <strong>{replacement?.name}</strong> will buy for <strong>{after}</strong>.</p>
      ) : (
        <p><strong>{before}</strong> will buy for <strong>{after}</strong> instead of {member.name}.</p>
      )}
      {action === "replace" && from.group === "PICNIC" && <p>{replacement?.name} will also be signed up for the picnic.</p>}
      {action === "move" && (
        <p>
          {member.name} joins the other group at a random place, so they and one person there also get a new partner.{" "}
          {to === "PICNIC" ? "They will be signed up for the picnic." : "They will no longer be signed up for the picnic."}
        </p>
      )}
      <p>
        {emailing && `${who} be emailed their new partner. `}No other pair changes.
        {action !== "move" && ` ${member.name} is not emailed, so please tell them yourself.`}
      </p>
    </div>
  );
}
