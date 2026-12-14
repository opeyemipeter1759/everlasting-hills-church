import PledgesAdmin from "@/components/dashboard/leader-pledges/admin/PledgesAdmin";

export const metadata = { title: "Leaders' pledges" };

/** Pastor, Admin and Super Admin: leaders' monthly pledges against the church's target. */
export default function LeaderPledgesPage() {
  return <PledgesAdmin />;
}
