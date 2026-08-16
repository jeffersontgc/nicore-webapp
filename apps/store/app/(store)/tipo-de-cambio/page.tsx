import type { Metadata } from "next";

import ModuleStub from "@/components/layout/module-stub";

export const metadata: Metadata = { title: "Tipo de cambio · Nicore" };

const Page = () => {
  return (
    <ModuleStub
      title="Tipo de cambio"
      description="La tasa córdoba–dólar con la que se convierte, y su histórico."
      available={[
        "exchangeRates — histórico de tasas",
        "exchangeRate — tasa de una fecha",
        "currencies — monedas",
        "convertCurrency — convertir un monto",
        "registerExchangeRate — registrar la tasa del día",
      ]}
    />
  );
};

export default Page;
