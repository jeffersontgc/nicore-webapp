import type { Metadata } from "next";

import StockView from "@/components/inventario/stock-view";

export const metadata: Metadata = { title: "Inventario · Nicore" };

const InventarioPage = () => {
  return <StockView />;
};

export default InventarioPage;
