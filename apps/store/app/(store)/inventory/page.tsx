import type { Metadata } from "next";

import StockView from "@/components/inventory/stock-view";

export const metadata: Metadata = { title: "Inventario · Nicore" };

const InventarioPage = () => {
  return <StockView />;
};

export default InventarioPage;
