import { CheckInAudit } from "@/components/dashboard/care-check-ins/audit/CheckInAudit";

export const metadata = { title: "Leader feedback" };

/** Every conversation leaders logged with members and first-timers, and who logged it. */
export default function LeaderFeedbackPage() {
  return <CheckInAudit />;
}
