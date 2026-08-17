import type { Metadata } from "next";

import CashView from "@/components/caja/cash-view";

export const metadata: Metadata = { title: "Caja · Nicore" };

const CajaPage = () => {
  return <CashView />;
};

export default CajaPage;
