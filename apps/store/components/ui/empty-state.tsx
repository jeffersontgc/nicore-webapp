import type { LucideIcon } from "lucide-react";

interface Props {
  icon?: LucideIcon;
  title: string;
  description?: string;
  /** Acción para salir del vacío: un botón de "Crear…". */
  action?: React.ReactNode;
}

/**
 * "No hay nada, y está bien." (`.empty` del prototipo)
 *
 * Es distinto de `ErrorNote`, que es "no se pudo cargar". Mostrar un fallo de
 * red como si fuera una lista vacía hace que el dueño crea que perdió datos.
 */
const EmptyState = ({ icon: Icon, title, description, action }: Props) => {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {Icon ? (
        <div className="mb-3.5 grid h-[46px] w-[46px] place-items-center rounded-full bg-superficie-2 text-tenue ring-1 ring-borde-2">
          <Icon size={21} strokeWidth={1.75} aria-hidden="true" />
        </div>
      ) : null}
      <h3 className="text-base leading-snug font-[660] tracking-[-0.02em] text-texto">
        {title}
      </h3>
      {description ? (
        <p className="mt-1.5 max-w-[46ch] text-[13.3px] text-tenue">
          {description}
        </p>
      ) : null}
      {action ? (
        <div className="mt-[18px] flex flex-wrap justify-center gap-2.5">
          {action}
        </div>
      ) : null}
    </div>
  );
};

export default EmptyState;
