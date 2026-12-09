import type { Metadata } from "next";

import TaxesView from "@/components/taxes/taxes-view";

export const metadata: Metadata = { title: "Impuestos · Nicore" };

const TaxesPage = () => {
  return <TaxesView />;
};

export default TaxesPage;
