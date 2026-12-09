import { Hammer } from "lucide-react";

import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import PageHeader from "@/components/ui/page-header";

interface Props {
  title: string;
  /** Qué hará el módulo, en una frase, desde el lado del usuario. */
  description: string;
  /** Lo que el backend ya expone para esto. Es la lista de trabajo real. */
  available: string[];
}

/**
 * Módulo con API pero sin pantalla todavía.
 *
 * Existe porque la barra lateral **ya ofrece los diecinueve módulos** que el
 * backend expone para una tienda, y ocho de ellos aún no tienen interfaz.
 * Enlazar a un 404 sería peor, y esconderlos de la barra volvería a dejarlos
 * invisibles —que es justo el problema que se acaba de corregir—.
 *
 * Dice la verdad y enseña qué falta: no es un "próximamente" vacío, es la lista
 * de operaciones que ya responden y a las que solo les falta la pantalla.
 */
const ModuleStub = ({ title, description, available }: Props) => {
  return (
    <div className="space-y-6">
      <PageHeader title={title} description={description} />

      <Card>
        <EmptyState
          icon={Hammer}
          title="La pantalla todavía no está"
          description="El servidor ya responde a lo de abajo; falta construir la interfaz."
        />

        <ul className="mx-auto max-w-prose space-y-1.5 border-t border-borde-2 px-5 py-4">
          {available.map((item) => (
            <li
              key={item}
              className="cifra flex gap-2 text-[13px] text-tenue before:text-tenue-2 before:content-['—']"
            >
              {item}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
};

export default ModuleStub;
