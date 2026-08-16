import type { Metadata } from "next";

import ModuleStub from "@/components/layout/module-stub";

export const metadata: Metadata = { title: "Empleados · Nicore" };

const Page = () => {
  return (
    <ModuleStub
      title="Empleados"
      description="La ficha de quien trabaja en la tienda: puesto, área y datos de contacto."
      available={[
        "employees — listado paginado",
        "employee — ficha",
        "departments — áreas",
        "positions — puestos",
      ]}
    />
  );
};

export default Page;
