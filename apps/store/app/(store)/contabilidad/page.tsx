import type { Metadata } from "next";

import ModuleStub from "@/components/layout/module-stub";

export const metadata: Metadata = { title: "Contabilidad · Nicore" };

const Page = () => {
  return (
    <ModuleStub
      title="Contabilidad"
      description="Cuentas, asientos y saldos, para quien lleva libros."
      available={[
        "accounts — catálogo de cuentas",
        "financialAccounts — cuentas financieras",
        "journalEntries — asientos",
        "journalEntry — detalle de un asiento",
      ]}
    />
  );
};

export default Page;
