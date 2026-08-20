import type { Metadata } from "next";

import CommissionsView from "@/components/comisiones/commissions-view";

export const metadata: Metadata = { title: "Comisiones · Nicore" };

const CommissionsPage = () => {
  return <CommissionsView />;
};

export default CommissionsPage;
