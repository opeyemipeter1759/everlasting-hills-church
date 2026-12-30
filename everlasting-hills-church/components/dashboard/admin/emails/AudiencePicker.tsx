"use client";

import type { AudienceFilter } from "@/lib/api/emails";
import AudienceGroupFields from "./AudienceGroupFields";
import { LABEL, OFF, ON } from "./audience-fields";
import { MODES } from "./audience-modes";

/** "Send to": everyone, all workers, or any mix of roles, units, first-timers
 * and people. */
export default function AudiencePicker({
  value,
  onChange,
}: {
  value: AudienceFilter;
  onChange: (next: AudienceFilter) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <span className={LABEL}>Send to</span>
        <div className="grid grid-cols-3 gap-1.5">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              aria-pressed={value.mode === m.value}
              // Keeps any groups already picked, so switching back restores them.
              onClick={() => onChange({ ...value, mode: m.value })}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${value.mode === m.value ? ON : OFF}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      {/* Hidden rather than unmounted, so picked names survive a switch. */}
      <div hidden={value.mode !== "GROUPS"}>
        <AudienceGroupFields value={value} onChange={onChange} />
      </div>
    </div>
  );
}
