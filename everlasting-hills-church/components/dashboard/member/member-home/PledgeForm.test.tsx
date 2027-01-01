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

  const prefill = { fullName: "Ada Obi", phone: "0810 235 5043", email: "ada@example.com" };
  const finish = () => {
    fireEvent.click(screen.getByLabelText("Yes"));
    fireEvent.click(screen.getByLabelText(/I confirm that the amount stated above/));
    fireEvent.click(screen.getByRole("button", { name: "Submit my pledge" }));
  };

  it("asks first whether they will give monthly or once", () => {
    render(<PledgeForm existing={null} prefill={prefill} onSaved={onSaved} access="public" />);
    expect(screen.getByRole("group", { name: /How would you like to give/ })).toBeInTheDocument();
    expect(screen.queryByLabelText(/How much/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Submit my pledge" }));
    expect(screen.getByText("Choose monthly giving or giving once")).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("takes monthly giving as an amount and a day of the month, with no end date and no total", async () => {
    const saved = { id: "pledge-1" };
    mutateAsync.mockResolvedValue(saved);
    render(<PledgeForm existing={null} prefill={prefill} onSaved={onSaved} access="public" />);
    fireEvent.click(screen.getByLabelText(/Monthly, consistently/));
    expect(screen.queryByLabelText(/When will you give it/)).toBeNull();
    fireEvent.change(screen.getByLabelText(/How much do you wish to pledge monthly/), { target: { value: "50000" } });
    fireEvent.change(screen.getByLabelText(/Which day of the month/), { target: { value: "5" } });
    finish();
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({
      fullName: "Ada Obi", phone: "0810 235 5043", email: "ada@example.com",
      method: "MONTHLY", installmentAmount: 50_000, payDay: 5, contactMe: true, confirmed: true,
    }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
  });

  it("takes a one-off gift as an amount and the day it will be given", async () => {
    mutateAsync.mockResolvedValue({});
    render(<PledgeForm existing={null} prefill={prefill} onSaved={onSaved} />);
    fireEvent.click(screen.getByLabelText(/^Once/));
    expect(screen.queryByLabelText(/Which day of the month/)).toBeNull();
    fireEvent.change(screen.getByLabelText(/How much do you wish to give/), { target: { value: "500000" } });
    fireEvent.change(screen.getByLabelText(/When will you give it/), { target: { value: "2099-03-01" } });
    finish();
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ method: "ONE_TIME", amount: 500_000, completeBy: "2099-03-01" })));
    expect(mutateAsync.mock.calls[0][0]).not.toHaveProperty("payDay");
  });

  it("says what is missing for each way of giving", () => {
    render(<PledgeForm existing={null} prefill={prefill} onSaved={onSaved} />);
    fireEvent.click(screen.getByLabelText(/Monthly, consistently/));
    fireEvent.click(screen.getByRole("button", { name: "Submit my pledge" }));
    expect(screen.getByText("Enter how much you wish to pledge monthly")).toBeInTheDocument();
    expect(screen.getByText("Choose the day of the month you will give")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/^Once/));
    expect(screen.getByText("Enter how much you wish to give")).toBeInTheDocument();
    expect(screen.getByText("Choose when you will give")).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("opens an existing monthly pledge with its amount and day filled in", () => {
    const existing = { id: "p", fullName: "Ada Obi", phone: "0810", email: "a@b.co", amount: null, method: "MONTHLY", methodOther: null, installmentAmount: 20_000, payDay: 28, completeBy: null, contactMe: false, installments: [], amountGiven: 0, balance: null, progressPercent: null, createdAt: "", updatedAt: "" } as never;
    render(<PledgeForm existing={existing} prefill={prefill} onSaved={onSaved} />);
    expect(screen.getByLabelText(/Monthly, consistently/)).toBeChecked();
    expect(screen.getByLabelText(/How much do you wish to pledge monthly/)).toHaveValue("20,000");
    expect(screen.getByLabelText(/Which day of the month/)).toHaveValue("28");
  });
});
