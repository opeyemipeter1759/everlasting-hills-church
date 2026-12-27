import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSubmitPledge } from "@/lib/api/pledges";
import PledgeForm from "./PledgeForm";

vi.mock("@/lib/api/pledges", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/pledges")>()),
  useSubmitPledge: vi.fn(),
}));

const mutateAsync = vi.fn();
const onSaved = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSubmitPledge).mockReturnValue({
    mutateAsync,
    isPending: false,
    isError: false,
    error: null,
  } as never);
});

afterEach(cleanup);

describe("Financial Pledge Form", () => {
  it("uses the public submission flow when rendered on the public pledge page", () => {
    render(
      <PledgeForm
        existing={null}
        prefill={{ fullName: "", phone: "", email: "" }}
        onSaved={onSaved}
        access="public"
      />,
    );

    expect(useSubmitPledge).toHaveBeenCalledWith(undefined, "public");
    expect(screen.getByLabelText(/Full Name/).className).not.toContain("dark:bg-white/5");
    expect(screen.getByText("Full Name").className).not.toContain("dark:text-white");
  });

  it("requires the member's confirmation before submitting", () => {
    render(
      <PledgeForm
        existing={null}
        prefill={{ fullName: "", phone: "", email: "" }}
        onSaved={onSaved}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Submit my pledge" }));

    expect(screen.getByText("Enter your full name")).toBeInTheDocument();
    expect(screen.getByText("Please tick the pledge confirmation")).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByLabelText(/Full Name/));
  });

  it("asks only how much a month and until when, and sends the worked-out total", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-10T09:00:00Z"));
    const saved = { id: "pledge-1" };
    mutateAsync.mockResolvedValue(saved);
    render(<PledgeForm existing={null} prefill={{ fullName: "Ada Obi", phone: "0810 235 5043", email: "ada@example.com" }} onSaved={onSaved} access="public" />);

    for (const gone of ["One-time payment", "Weekly installments", "Monthly installments", "Other"]) expect(screen.queryByLabelText(gone)).toBeNull();
    expect(screen.queryByLabelText(/How much would you like to pledge towards/)).toBeNull();
    fireEvent.change(screen.getByLabelText(/How much do you wish to pledge monthly/), { target: { value: "50000" } });
    fireEvent.change(screen.getByLabelText(/Until when will you give each month/), { target: { value: "2027-12-31" } });
    expect(screen.getByRole("status")).toHaveTextContent("Your pledge: ₦50,000 a month for 12 months, ₦600,000 in total.");
    fireEvent.click(screen.getByLabelText("Yes"));
    fireEvent.click(screen.getByLabelText(/I confirm that the amount stated above/));
    fireEvent.click(screen.getByRole("button", { name: "Submit my pledge" }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({
      fullName: "Ada Obi", phone: "0810 235 5043", email: "ada@example.com",
      amount: 600_000, method: "MONTHLY", installmentAmount: 50_000, completeBy: "2027-12-31", contactMe: true, confirmed: true,
    }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    vi.useRealTimers();
  });

  it("asks for the monthly amount when it is left out", () => {
    render(<PledgeForm existing={null} prefill={{ fullName: "Ada Obi", phone: "0810 235 5043", email: "ada@example.com" }} onSaved={onSaved} />);
    fireEvent.click(screen.getByRole("button", { name: "Submit my pledge" }));
    expect(screen.getByText("Enter how much you wish to pledge monthly")).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });
});
