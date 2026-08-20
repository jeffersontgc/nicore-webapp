import type { Metadata } from "next";

import DeliveriesView from "@/components/entregas/deliveries-view";

export const metadata: Metadata = { title: "Entregas · Nicore" };

const EntregasPage = () => {
  return <DeliveriesView />;
};

export default EntregasPage;
