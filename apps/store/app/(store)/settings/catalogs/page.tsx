import type { Metadata } from "next";

import CatalogsView from "@/components/settings/catalogs-view";

export const metadata: Metadata = { title: "Catálogos · Nicore" };

const CatalogosPage = () => {
  return <CatalogsView />;
};

export default CatalogosPage;
