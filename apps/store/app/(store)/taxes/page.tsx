import type { Metadata } from "next";

import StoreTodayGate from "@/components/layout/store-today-gate";
import TaxesView from "@/components/taxes/taxes-view";

export const metadata: Metadata = { title: "Impuestos · Nicore" };

const TaxesPage = () => {
  return (
    <StoreTodayGate>
      <TaxesView />
    </StoreTodayGate>
  );
};

export default TaxesPage;
