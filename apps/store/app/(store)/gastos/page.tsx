import type { Metadata } from "next";

import ModuleStub from "@/components/layout/module-stub";

export const metadata: Metadata = { title: "Gastos · Nicore" };

const Page = () => {
  return (
    <ModuleStub
      title="Gastos"
      description="Lo que sale de la caja que no es mercadería: alquiler, luz, transporte."
      available={[
        "expenses — listado paginado",
        "expense — detalle",
        "expenseCategories — categorías",
      ]}
    />
  );
};

export default Page;
