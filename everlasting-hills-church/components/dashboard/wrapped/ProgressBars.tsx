/**
 * One bar per slide. Past slides are full, the current one fills over `ms`
 * (frozen while paused), later ones are empty.
 */
export function ProgressBars({ count, index, ms, paused }: { count: number; index: number; ms: number; paused: boolean }) {
  return (
    <div className="flex gap-1" aria-hidden="true">
      <style>{"@keyframes ehcWrappedFill{from{transform:scaleX(0)}to{transform:scaleX(1)}}"}</style>
      {Array.from({ length: count }, (_, i) => {
        const filling = i === index && ms > 0 && i < count - 1;
        return (
          <span key={`${i}-${i === index ? index : "x"}`} data-testid="story-progress" className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
            <span className="block h-full origin-left rounded-full bg-white"
              style={filling
                ? { animation: `ehcWrappedFill ${ms}ms linear forwards`, animationPlayState: paused ? "paused" : "running" }
                : { transform: `scaleX(${i <= index ? 1 : 0})` }} />
          </span>
        );
      })}
    </div>
  );
}
