import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WrappedResponse } from "@/lib/api/wrapped";
import { sampleYear } from "./wrapped-fixtures";

const state = vi.hoisted(() => ({ data: undefined as WrappedResponse | undefined }));
vi.mock("@/lib/api/wrapped", () => ({ useWrapped: () => ({ data: state.data }) }));
const mockWrapped = (d: WrappedResponse | undefined) => { state.data = d; };

import { WrappedDashboardCard } from "./WrappedDashboardCard";

afterEach(cleanup);

describe("WrappedDashboardCard", () => {
  it("shows the card only while Wrapped is open", () => {
    mockWrapped({ ...sampleYear, open: true });
    render(<WrappedDashboardCard />);
    expect(screen.getByRole("link", { name: /Your 2026 Wrapped is here/ })).toHaveAttribute("href", "/dashboard/wrapped");
    cleanup();
    mockWrapped({ open: false, year: null, member: null, gathering: null, word: null, writing: null, church: null, awards: [] });
    const { container } = render(<WrappedDashboardCard />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows nothing while loading", () => {
    mockWrapped(undefined);
    const { container } = render(<WrappedDashboardCard />);
    expect(container).toBeEmptyDOMElement();
  });
});
