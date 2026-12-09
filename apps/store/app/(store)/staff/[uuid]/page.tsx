import type { Metadata } from "next";

import StoreTodayGate from "@/components/layout/store-today-gate";
import ProfileView from "@/components/staff/profile-view";

export const metadata: Metadata = { title: "Ficha del personal · Nicore" };

/**
 * La ficha de una persona, en su propia ruta.
 *
 * Es una ruta y no un diálogo para que se pueda compartir por enlace, abrir
 * desde una notificación y cerrar con el botón de atrás del navegador.
 */
const EmployeePage = async ({
  params,
}: {
  params: Promise<{ uuid: string }>;
}) => {
  const { uuid } = await params;
  return (
    <StoreTodayGate>
      <ProfileView employeeUuid={uuid} />
    </StoreTodayGate>
  );
};

export default EmployeePage;
