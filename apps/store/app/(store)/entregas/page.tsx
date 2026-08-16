import type { Metadata } from "next";

import ModuleStub from "@/components/layout/module-stub";

export const metadata: Metadata = { title: "Entregas · Nicore" };

const Page = () => {
  return (
    <ModuleStub
      title="Entregas"
      description="Reparto a domicilio: a quién se lleva, quién lo lleva y en qué estado va."
      available={[
        "deliveries — listado de entregas",
        "delivery — detalle de una entrega",
      ]}
    />
  );
};

export default Page;
