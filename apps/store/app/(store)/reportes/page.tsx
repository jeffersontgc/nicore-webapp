import type { Metadata } from "next";

import ReportsView from "@/components/reportes/reports-view";

export const metadata: Metadata = { title: "Reportes · Nicore" };

const ReportesPage = () => {
  return <ReportsView />;
};

export default ReportesPage;
