export interface Column<T> {
  key: string;
  header: string;
  /** Las cifras van a la derecha; el texto, a la izquierda. */
  align?: "left" | "right";
  /**
   * Oculta la columna por debajo de este ancho.
   *
   * En pantallas chicas se ocultan las columnas menos urgentes en vez de
   * encogerlas todas: seis columnas apretadas no se leen ninguna.
   */
  hideBelow?: "sm" | "md" | "lg";
  render: (row: T) => React.ReactNode;
}

interface Props<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Descripción para lector de pantalla. No se ve. */
  caption: string;
  /** Ancho mínimo antes de que aparezca el scroll horizontal propio. */
  minWidth?: string;
}

const HIDE: Record<"sm" | "md" | "lg", string> = {
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
};

/**
 * Tabla de datos.
 *
 * Lleva **su propio scroll horizontal** para que el cuerpo de la página nunca
 * se desplace de lado, que es lo que rompe la lectura en un teléfono.
 *
 * Las cifras van con `.cifra` (`tabular-nums`) desde quien las pinta: sin eso
 * los dígitos cambian de ancho entre filas y una columna de totales se vuelve
 * ilegible. Ver docs/brand.md § 4.
 */
const Table = <T,>({ columns, rows, rowKey, caption, minWidth = "34rem" }: Props<T>) => {
  return (
    <div className="overflow-x-auto">
      <table
        className="w-full border-collapse text-left"
        style={{ minWidth }}
      >
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-borde bg-superficie-2">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`px-4 py-2.5 text-xs font-semibold tracking-[0.04em] text-tenue uppercase ${
                  column.align === "right" ? "text-right" : ""
                } ${column.hideBelow ? HIDE[column.hideBelow] : ""}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className="border-b border-borde transition-colors last:border-0 hover:bg-superficie-2"
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`px-4 py-3 align-middle text-sm text-texto ${
                    column.align === "right" ? "text-right" : ""
                  } ${column.hideBelow ? HIDE[column.hideBelow] : ""}`}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default Table;
