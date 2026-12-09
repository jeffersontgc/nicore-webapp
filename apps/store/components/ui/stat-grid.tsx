type StatGridColumns = 2 | 3 | 4 | 5;

interface StatGridProps {
  /** Columnas desde `lg`. Por debajo son siempre 2. Por defecto 4. */
  columns?: StatGridColumns;
  children: React.ReactNode;
  className?: string;
}

const DESKTOP_COLUMNS: Record<StatGridColumns, string> = {
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
  5: "lg:grid-cols-5",
};

/**
 * Grilla de KPIs (`.kpis` del prototipo): una sola superficie con hairlines
 * entre celdas, no tarjetas sueltas. Los hijos son `<StatCard bare />`.
 *
 * Las líneas son el fondo que asoma por el `gap-px`; por eso el número de
 * celdas conviene que llene las filas. En 2 columnas, una última celda impar
 * se extiende a todo el ancho.
 */
const StatGrid = ({ columns = 4, children, className = "" }: StatGridProps) => {
  return (
    <div
      className={`grid grid-cols-2 gap-px overflow-hidden rounded-tarjeta border border-borde bg-borde-2 shadow-sm max-lg:[&>*:last-child:nth-child(odd)]:col-span-2 ${DESKTOP_COLUMNS[columns]} ${className}`}
    >
      {children}
    </div>
  );
};

export default StatGrid;
