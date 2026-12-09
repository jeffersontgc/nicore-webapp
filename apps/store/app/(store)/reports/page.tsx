import type { Metadata } from "next";

import StoreTodayGate from "@/components/layout/store-today-gate";
import ReportsView from "@/components/reports/reports-view";

export const metadata: Metadata = { title: "Reportes · Nicore" };

const ReportesPage = () => {
  return (
    <StoreTodayGate>
      <ReportsView />
    </StoreTodayGate>
  );
};

export default ReportesPage;
