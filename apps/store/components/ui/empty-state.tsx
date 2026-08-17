import type { LucideIcon } from "lucide-react";

interface Props {
  icon?: LucideIcon;
  title: string;
  description?: string;
}

/**
 * "No hay nada, y está bien."
 *
 * Es distinto de `ErrorNote`, que es "no se pudo cargar". Mostrar un fallo de
 * red como si fuera una lista vacía hace que el dueño crea que perdió datos.
 */
const EmptyState = ({ icon: Icon, title, description }: Props) => {
  return (
    <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
      {Icon ? (
        <Icon
          size={32}
          strokeWidth={1.75}
          aria-hidden="true"
          className="text-tenue/60"
        />
      ) : null}
      <p className="text-[15px] font-medium text-texto">{title}</p>
      {description ? (
        <p className="max-w-sm text-sm text-tenue">{description}</p>
      ) : null}
    </div>
  );
};

export default EmptyState;
