import type { WrappedAward } from "@/lib/api/wrapped";
import { SlideFrame } from "./SlideFrame";
import { initials, plural } from "./copy";

function Face({ name, photoUrl }: { name: string; photoUrl: string | null }) {
  const ring = "h-20 w-20 rounded-full border-4 border-white/80 shadow-lg";
  return photoUrl
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={photoUrl} alt={name} className={`${ring} object-cover`} />
    : <span aria-hidden="true" className={`${ring} flex items-center justify-center bg-white/20 text-2xl font-black`}>{initials(name)}</span>;
}

/** One award: the church's winner(s), with photos, and where the member placed. */
export function AwardSlide({ award }: { award: WrappedAward }) {
  const { winners, othersCount, mine, unit } = award;
  const you = `You: ${plural(mine.value, unit)}${mine.topPercent !== null ? ` · Top ${mine.topPercent}%` : ""}`;
  return (
    <SlideFrame label={award.title}>
      {winners.length === 0 ? (
        <p className="text-3xl font-black">No winner yet</p>
      ) : (
        <>
          <div className="flex justify-center -space-x-3">
            {winners.map((w) => <Face key={w.name} name={w.name} photoUrl={w.photoUrl} />)}
          </div>
          <p className="text-2xl font-black">
            {winners.map((w) => w.name).join(", ")}
            {othersCount > 0 && <span className="font-semibold text-white/80"> and {othersCount} others</span>}
          </p>
          <p className="text-white/80">{plural(winners[0]!.value, unit)}</p>
        </>
      )}
      <p className="mt-4 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold">{you}</p>
    </SlideFrame>
  );
}
