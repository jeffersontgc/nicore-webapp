import type { Metadata } from "next";

import AccountingView from "@/components/contabilidad/accounting-view";

export const metadata: Metadata = { title: "Contabilidad · Nicore" };

const ContabilidadPage = () => {
  return <AccountingView />;
};

export default ContabilidadPage;
