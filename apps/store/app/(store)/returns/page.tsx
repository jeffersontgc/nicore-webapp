import type { Metadata } from "next";

import StoreTodayGate from "@/components/layout/store-today-gate";
import ReturnsView from "@/components/returns/returns-view";

export const metadata: Metadata = { title: "Devoluciones · Nicore" };

const ReturnsPage = () => {
  return (
    <StoreTodayGate>
      <ReturnsView />
    </StoreTodayGate>
  );
};

export default ReturnsPage;
