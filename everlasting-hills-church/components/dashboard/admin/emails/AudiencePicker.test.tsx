import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AudienceFilter } from "@/lib/api/emails";
import AudiencePicker from "./AudiencePicker";
import { toAudience } from "./audience-modes";

vi.mock("@/lib/api", () => ({
  useUnitsList: () => ({ data: [{ id: "u1", name: "Choir" }, { id: "u2", name: "Media" }, { id: "u3", name: "Ushering" }] }),
}));
vi.mock("@/lib/api/people", () => ({ usePeople: () => ({ data: { data: [] }, isLoading: false }) }));

let current: AudienceFilter;
function Harness() {
  const [value, setValue] = useState<AudienceFilter>({ mode: "ALL" });
  current = value;
  return <AudiencePicker value={value} onChange={setValue} />;
}

describe("AudiencePicker", () => {
  it("combines several roles, including Leaders, with several units", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Choose groups" }));
    expect(toAudience(current)).toBeNull();

    const roles = within(screen.getByRole("group", { name: "Roles" }));
    await user.click(roles.getByRole("button", { name: /^Leaders/ }));
    await user.click(roles.getByRole("button", { name: "Finance Head" }));
    const units = within(screen.getByRole("group", { name: "Units" }));
    await user.click(units.getByRole("button", { name: "Choir" }));
    await user.type(units.getByLabelText("Search units by name"), "med");
    expect(units.queryByRole("button", { name: "Ushering" })).toBeNull();
    await user.click(units.getByRole("button", { name: "Media" }));

    expect(toAudience(current)).toEqual({ mode: "GROUPS", roles: ["LEADERS", "FINANCE_HEAD"], unitIds: ["u1", "u2"] });

    await user.click(screen.getByRole("button", { name: "Remove Choir" }));
    expect(toAudience(current)?.unitIds).toEqual(["u2"]);

    await user.click(screen.getByRole("button", { name: "All members" }));
    expect(toAudience(current)).toEqual({ mode: "ALL" });
  });
});
