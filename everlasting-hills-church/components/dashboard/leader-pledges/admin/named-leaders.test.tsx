import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const add = vi.fn().mockResolvedValue([]);
const remove = vi.fn().mockResolvedValue([]);
let named: { profileId: string; name: string }[] = [];
vi.mock("@/lib/api/pledge-admin", () => ({
  useNamedLeaders: () => ({ data: named, isError: false }),
  useAddLeader: () => ({ mutateAsync: add, isPending: false }),
  useRemoveLeader: () => ({ mutateAsync: remove, isPending: false }),
}));
vi.mock("@/lib/api/people", () => ({
  usePeople: () => ({
    data: { data: [{ profileId: "u1", firstName: "Ada", lastName: "Obi", email: null }, { profileId: null, firstName: "No", lastName: "Login", email: null }] },
    isLoading: false,
    isError: false,
  }),
}));
vi.mock("@/components/dashboard/follow-up/MasterListToolbar", () => ({ useDebounced: (v: string) => v }));

import { NamedLeaders } from "./NamedLeaders";

beforeEach(() => { named = []; vi.clearAllMocks(); });
afterEach(cleanup);
const search = () => fireEvent.change(screen.getByLabelText("Search members"), { target: { value: "ada" } });

describe("adding a leader by name", () => {
  it("adds a member found by search, and leaves out people without a login", async () => {
    render(<NamedLeaders />);
    search();
    expect(screen.queryByRole("button", { name: "Add No Login" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add Ada Obi" }));
    await waitFor(() => expect(add).toHaveBeenCalledWith("u1"));
  });

  it("does not offer someone already added, and can remove them", async () => {
    named = [{ profileId: "u1", name: "Ada Obi" }];
    render(<NamedLeaders />);
    search();
    expect(screen.getByRole("button", { name: "Add Ada Obi" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Remove Ada Obi" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("u1"));
  });
});
