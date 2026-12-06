import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WrappedResponse } from "@/lib/api/wrapped";
import { sampleYear } from "@/components/dashboard/wrapped/wrapped-fixtures";

const state = vi.hoisted(() => ({ signedIn: false, data: undefined as WrappedResponse | undefined }));
vi.mock("@/hooks", () => ({ useSessionReady: () => ({ ready: true, user: state.signedIn ? { loggedIn: true } : null }) }));
vi.mock("@/lib/api/wrapped", () => ({ useWrapped: () => ({ data: state.data }) }));

import WrappedHomeBanner from "./WrappedHomeBanner";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("WrappedHomeBanner", () => {
  it("invites a signed-in member to watch their Wrapped", () => {
    state.signedIn = true;
    state.data = sampleYear;
    render(<WrappedHomeBanner />);
    expect(screen.getByRole("link", { name: /Watch your 2026 Wrapped/ })).toHaveAttribute("href", "/dashboard/wrapped");
  });

  it("asks a visitor to sign in during December and January", () => {
    vi.useFakeTimers({ now: new Date("2026-12-10T10:00:00Z"), toFake: ["Date"] });
    state.signedIn = false;
    state.data = undefined;
    render(<WrappedHomeBanner />);
    expect(screen.getByRole("link", { name: /Sign in to watch/ })).toHaveAttribute("href", "/dashboard/wrapped");
  });

  it("is hidden the rest of the year", () => {
    vi.useFakeTimers({ now: new Date("2026-07-10T10:00:00Z"), toFake: ["Date"] });
    state.signedIn = false;
    const { container } = render(<WrappedHomeBanner />);
    expect(container).toBeEmptyDOMElement();
  });
});
