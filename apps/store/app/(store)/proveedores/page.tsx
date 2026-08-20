import type { Metadata } from "next";

import SuppliersView from "@/components/proveedores/suppliers-view";

export const metadata: Metadata = { title: "Proveedores · Nicore" };

const ProveedoresPage = () => {
  return <SuppliersView />;
};

export default ProveedoresPage;
