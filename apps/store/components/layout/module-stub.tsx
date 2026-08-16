import { Hammer } from "lucide-react";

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
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">{title}</h1>
        <p className="max-w-prose text-[15px] text-tenue text-pretty">
          {description}
        </p>
      </header>

      <section className="max-w-prose rounded-tarjeta border border-borde bg-superficie p-5">
        <p className="flex items-center gap-2.5 text-sm font-semibold text-texto">
          <Hammer size={17} aria-hidden="true" className="text-aviso" />
          La pantalla todavía no está
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-tenue">
          El servidor ya responde a lo de abajo; falta construir la interfaz.
        </p>

        <ul className="mt-4 space-y-1.5">
          {available.map((item) => (
            <li
              key={item}
              className="cifra flex gap-2 text-sm text-tenue before:text-tenue/50 before:content-['—']"
            >
              {item}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};

export default ModuleStub;
