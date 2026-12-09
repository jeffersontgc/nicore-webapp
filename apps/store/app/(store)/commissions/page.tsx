import type { Metadata } from "next";

import StoreTodayGate from "@/components/layout/store-today-gate";
import CommissionsView from "@/components/commissions/commissions-view";

export const metadata: Metadata = { title: "Comisiones · Nicore" };

const CommissionsPage = () => {
  return (
    <StoreTodayGate>
      <CommissionsView />
    </StoreTodayGate>
  );
};

export default CommissionsPage;
