import { notFound } from "next/navigation";

import BoneScenes from "@/components/dashboard/bone-scenes";

/**
 * Ruta de captura de Boneyard. **Solo existe en desarrollo.**
 *
 * `yarn bones` la visita con un navegador headless para medir los fixtures del
 * panel. En producción devuelve 404: es andamiaje de la herramienta, y una
 * pantalla con datos de mentira servida a un cliente parece un fallo del
 * sistema. Ver docs/skeletons.md.
 *
 * No va en la lista `PROTECTED` del proxy —es la razón de que exista— así que
 * no debe mostrar ningún dato real. Solo pinta fixtures.
 */
const BonesPage = () => {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Captura de skeletons
        </h1>
        <p className="text-sm text-tenue">
          Andamiaje de <code>yarn bones</code>. No hay datos reales aquí.
        </p>
      </header>

      <BoneScenes />
    </div>
  );
};

export default BonesPage;
