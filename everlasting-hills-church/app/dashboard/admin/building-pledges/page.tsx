import { redirect } from "next/navigation";

/** The old Building pledges page: leaders' pledges now live under Giving. */
export default function BuildingPledgesMoved() {
  redirect("/dashboard/giving/pledges");
}
