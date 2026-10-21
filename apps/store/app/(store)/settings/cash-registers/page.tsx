import type { Metadata } from "next";

import CashRegistersView from "@/components/settings/cash-registers-view";

export const metadata: Metadata = { title: "Cajas · Nicore" };

const CajasPage = () => {
  return <CashRegistersView />;
};

export default CajasPage;
