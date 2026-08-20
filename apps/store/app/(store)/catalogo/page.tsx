import type { Metadata } from "next";

import CatalogView from "@/components/catalogo/catalog-view";

export const metadata: Metadata = { title: "Catálogo · Nicore" };

const CatalogoPage = () => {
  return <CatalogView />;
};

export default CatalogoPage;
