import type { Metadata } from "next";

import PosTemplatesView from "@/components/config/pos-templates-view";

export const metadata: Metadata = {
  title: "Plantillas del punto de venta · Nicore",
};

const PosTemplatesPage = () => {
  return <PosTemplatesView />;
};

export default PosTemplatesPage;
