import type { Metadata } from "next";

import ModuleStub from "@/components/layout/module-stub";

export const metadata: Metadata = { title: "Auditoría · Nicore" };

const Page = () => {
  return (
    <ModuleStub
      title="Auditoría"
      description="Quién hizo qué en esta tienda, cuándo y desde dónde."
      available={[
        "auditLogs — registro paginado",
        "auditLog — detalle con cambios",
        "auditActions — acciones",
        "auditEntityTypes — tipos de entidad",
      ]}
    />
  );
};

export default Page;
