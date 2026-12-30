"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useUnitsList } from "@/lib/api";
import { usePeople, type PersonRow } from "@/lib/api/people";
import type { AudienceFilter } from "@/lib/api/emails";
import ResultList from "@/components/dashboard/admin/people/assign-members-dialog/ResultList";
import { Chip, LABEL, ON, SearchBox } from "./audience-fields";
import { ROLE_OPTIONS, toggle } from "./audience-modes";

/** The "Choose groups" fields: roles, units, first-timers and people. */
export default function GroupFields({ value, onChange }: { value: AudienceFilter; onChange: (next: AudienceFilter) => void }) {
  const [unitSearch, setUnitSearch] = useState("");
  const [personSearch, setPersonSearch] = useState("");
  const [people, setPeople] = useState<PersonRow[]>([]);
  const { data: units = [], isLoading: unitsLoading } = useUnitsList();
  const peopleQuery = usePeople({ search: personSearch, limit: 12, sortBy: "name", sortOrder: "asc" });

  const roles = value.roles ?? [];
  const unitIds = value.unitIds ?? [];
  const shownUnits = units.filter((u) => u.name.toLowerCase().includes(unitSearch.trim().toLowerCase()));

  function togglePerson(p: PersonRow) {
    if (!p.profileId) return;
    const next = people.some((x) => x.id === p.id) ? people.filter((x) => x.id !== p.id) : [...people, p];
    setPeople(next);
    onChange({ ...value, memberIds: next.map((x) => x.id) });
  }

  const toggleRole = (role: (typeof roles)[number]) => onChange({ ...value, roles: toggle(roles, role) });
  const toggleUnit = (id: string) => onChange({ ...value, unitIds: toggle(unitIds, id) });
  const toggleFirstTimers = () => onChange({ ...value, firstTimers: !value.firstTimers });

  const picked = [
    ...ROLE_OPTIONS.filter((r) => roles.includes(r.value)).map((r) => ({
      key: `role-${r.value}`,
      label: r.label,
      remove: () => toggleRole(r.value),
    })),
    ...units
      .filter((u) => unitIds.includes(u.id))
      .map((u) => ({ key: `unit-${u.id}`, label: u.name, remove: () => toggleUnit(u.id) })),
    ...(value.firstTimers ? [{ key: "first-timers", label: "First-timers", remove: toggleFirstTimers }] : []),
    ...people.map((p) => ({ key: `person-${p.id}`, label: p.name, remove: () => togglePerson(p) })),
  ];

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Roles">
        <span className={LABEL}>Roles</span>
        <div className="flex flex-wrap gap-1.5">
          {ROLE_OPTIONS.map((r) => (
            <Chip key={r.value} label={r.label} selected={roles.includes(r.value)} onClick={() => toggleRole(r.value)} />
          ))}
          <Chip label="First-timers" selected={!!value.firstTimers} onClick={toggleFirstTimers} />
        </div>
      </div>

      <div role="group" aria-label="Units">
        <span className={LABEL}>Units</span>
        <SearchBox value={unitSearch} onChange={setUnitSearch} placeholder="Search units by name" />
        <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
          {shownUnits.map((u) => (
            <Chip key={u.id} label={u.name} selected={unitIds.includes(u.id)} onClick={() => toggleUnit(u.id)} />
          ))}
          {shownUnits.length === 0 && (
            <p className="px-1 py-2 text-xs text-gray-400">{unitsLoading ? "Loading units…" : "No units match."}</p>
          )}
        </div>
      </div>

      <div role="group" aria-label="People">
        <span className={LABEL}>People</span>
        <SearchBox value={personSearch} onChange={setPersonSearch} placeholder="Search by name or email" />
        {personSearch.trim() && (
          <ResultList
            rows={peopleQuery.data?.data ?? []}
            loading={peopleQuery.isLoading}
            isSelected={(p) => people.some((x) => x.id === p.id)}
            onPick={togglePerson}
            multi
          />
        )}
      </div>

      {picked.length > 0 && (
        <div role="group" aria-label="Selected">
          <span className={LABEL}>Selected</span>
          <ul className="flex flex-wrap gap-1.5">
            {picked.map((p) => (
              <li key={p.key} className={`inline-flex items-center gap-1 rounded-full border py-1 pl-3 pr-1.5 text-xs font-semibold ${ON}`}>
                {p.label}
                <button
                  type="button"
                  onClick={p.remove}
                  aria-label={`Remove ${p.label}`}
                  className="rounded-full p-0.5 hover:bg-[#87102C]/10"
                >
                  <X size={12} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
