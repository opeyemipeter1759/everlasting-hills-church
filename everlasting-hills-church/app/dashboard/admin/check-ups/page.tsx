import CheckUpsAdmin from "@/components/dashboard/admin/check-ups/CheckUpsAdmin";

export const metadata = { title: "Check-ups — Dashboard" };

/** Shuffle leaders onto members, workers and first-timers (same gender), approve, and follow their feedback (Admin and above). */
export default function CheckUpsAdminPage() {
  return <CheckUpsAdmin />;
}
