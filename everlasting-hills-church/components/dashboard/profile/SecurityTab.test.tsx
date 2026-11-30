import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SecurityTab } from "./SecurityTab";

const mocks = vi.hoisted(() => ({
  submit: vi.fn(),
  logout: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}));
vi.mock("@/lib/api", () => ({
  auth: { logout: mocks.logout },
  useChangePassword: () => ({ submit: mocks.submit, isLoading: false, isError: false, error: null }),
}));
vi.mock("@/components/ui/toast/toast", () => ({
  showToast: { success: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("profile security settings", () => {
  it("signs the current browser out after changing the password", async () => {
    mocks.submit.mockResolvedValue(undefined);
    mocks.logout.mockResolvedValue(undefined);
    render(<SecurityTab />);

    fireEvent.change(screen.getByLabelText(/New Password/), { target: { value: "new-password" } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/), { target: { value: "new-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Change Password" }));

    await waitFor(() => expect(mocks.logout).toHaveBeenCalledOnce());
    expect(mocks.submit).toHaveBeenCalledWith("new-password");
    expect(mocks.replace).toHaveBeenCalledWith("/login");
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });
});
