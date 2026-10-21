import type { Metadata } from "next";

import StoreDataView from "@/components/settings/store-data-view";

export const metadata: Metadata = { title: "Datos de la tienda · Nicore" };

const StoreDataPage = () => {
  return <StoreDataView />;
};

export default StoreDataPage;
