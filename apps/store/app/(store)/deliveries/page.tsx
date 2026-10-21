import type { Metadata } from "next";

import DeliveriesView from "@/components/deliveries/deliveries-view";

export const metadata: Metadata = { title: "Entregas · Nicore" };

const EntregasPage = () => {
  return <DeliveriesView />;
};

export default EntregasPage;
