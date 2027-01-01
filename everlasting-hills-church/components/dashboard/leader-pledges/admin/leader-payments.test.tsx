import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AdminPayment, PledgeRow } from "@/lib/api/pledge-admin";

const remove = vi.fn().mockResolvedValue({ deleted: true });
const pay = (o: Partial<AdminPayment>): AdminPayment => ({
  id: "pay1", periodMonth: "2027-01", amountKobo: 10_000_000, method: "TRANSFER", reference: null, note: null,
  paidAt: "2027-01-04T09:00:00Z", recordedBy: "leader", hasStatement: false, ...o,
});
vi.mock("@/lib/api/pledge-admin", () => ({
  adminStatementUrl: vi.fn(),
  usePledgePayments: () => ({ data: [pay({}), pay({ id: "pay2", method: "PAYSTACK", recordedBy: "online", amountKobo: 5_000_000 })], isLoading: false, isError: false }),
  useDeletePledgePayment: () => ({ mutateAsync: remove, isPending: false }),
}));
vi.mock("@/components/ui/toast/toast", () => ({ showToast: { success: vi.fn(), error: vi.fn() } }));

import { LeaderPayments } from "./LeaderPayments";

afterEach(() => { cleanup(); vi.clearAllMocks(); });
const row = { id: "pl1", name: "Gift Akpala", totalGivenKobo: 15_000_000 } as PledgeRow;

describe("an admin deleting a payment", () => {
  it("deletes a recorded payment after confirming, and never offers to delete an online one", async () => {
    render(<LeaderPayments row={row} onClose={() => {}} />);
    const buttons = screen.getAllByRole("button", { name: /^Delete ₦/ });
    expect(buttons).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /Delete ₦50,000/ })).toBeNull();
    fireEvent.click(buttons[0]);
    expect(remove).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "Delete this payment?" });
    expect(within(dialog).getByText(/can't be undone/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete payment" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("pay1"));
  });
});
