import type { Metadata } from "next";

import LayoutLab from "@/components/lab/layout-lab";

export const metadata: Metadata = {
  title: "Propuestas de armazón · Nicore",
  robots: { index: false, follow: false },
};

/**
 * Comparador de propuestas de navegación.
 *
 * **Es temporal.** Vive en `/lab` y fuera de las rutas protegidas para poder
 * enseñarse sin sesión. Cuando se apruebe una, esta carpeta y
 * `components/lab/` se borran enteras y lo elegido pasa a
 * `components/layout/app-shell.tsx`.
 */
const LayoutsLabPage = () => {
  return <LayoutLab />;
};

export default LayoutsLabPage;
