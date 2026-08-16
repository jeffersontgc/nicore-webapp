import type { Metadata } from "next";

import ModuleStub from "@/components/layout/module-stub";

export const metadata: Metadata = { title: "Comisiones · Nicore" };

const Page = () => {
  return (
    <ModuleStub
      title="Comisiones"
      description="Cuánto gana cada vendedor por lo que vende, y lo acumulado del período."
      available={[
        "commissionPlans — planes",
        "commissionPlan — detalle",
        "commissionEntries — devengado",
      ]}
    />
  );
};

export default Page;
