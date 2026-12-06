import { initials } from "./copy";

/** A person's photo in a ring, or their initials when there is no photo. */
export function Face({ name, photoUrl, size, label = true }: { name: string; photoUrl: string | null; size: string; label?: boolean }) {
  const ring = `${size} shrink-0 rounded-full border-4 border-white shadow-[0_12px_40px_rgba(0,0,0,0.35)]`;
  if (photoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photoUrl} alt={label ? name : ""} className={`${ring} object-cover`} />;
  }
  return (
    <span aria-hidden="true" className={`${ring} flex items-center justify-center bg-gradient-to-br from-white/40 to-white/10 font-display text-[2.2em] font-black`}>
      {initials(name)}
    </span>
  );
}
