import type { Metadata } from "next";

import CashView from "@/components/cash/cash-view";

export const metadata: Metadata = { title: "Caja · Nicore" };

const CajaPage = () => {
  return <CashView />;
};

export default CajaPage;
