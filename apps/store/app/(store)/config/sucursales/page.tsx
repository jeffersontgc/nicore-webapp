import type { Metadata } from "next";

import BranchesView from "@/components/config/branches-view";

export const metadata: Metadata = { title: "Sucursales · Nicore" };

const BranchesPage = () => {
  return <BranchesView />;
};

export default BranchesPage;
