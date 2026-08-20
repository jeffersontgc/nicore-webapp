import type { Metadata } from "next";

import RatesView from "@/components/tipo-de-cambio/rates-view";

export const metadata: Metadata = { title: "Tipo de cambio · Nicore" };

const TipoDeCambioPage = () => {
  return <RatesView />;
};

export default TipoDeCambioPage;
