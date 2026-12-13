import BuildingPledgesList from "@/components/dashboard/leader-pledges/BuildingPledgesList";

export const metadata = { title: "Building pledges — Dashboard" };

/** Every leader's building project pledge. Super Admin only, as the API is. */
export default function BuildingPledgesPage() {
  return <BuildingPledgesList />;
}
