import TruncatedText from "./truncated-text";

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
  /**
   * Nunca parte la línea: montos, fechas, códigos. Es el comportamiento de las
   * columnas alineadas a la derecha; en las de texto hay que pedirlo.
   */
  isNoWrap?: boolean;
  /**
   * Ancho máximo (CSS) de una columna de texto largo —nombres, notas—: recorta
   * con puntos suspensivos y muestra el texto completo en un tooltip solo si
   * quedó recortado. Si `render` devuelve texto, la celda usa `TruncatedText`;
   * si devuelve elementos, esos deben usar `TruncatedText` por su cuenta.
   */
  maxWidth?: string;
  /** Recorta la columna con `DEFAULT_TRUNCATE_WIDTH` cuando no hay `maxWidth`. */
  truncate?: boolean;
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

const DEFAULT_TRUNCATE_WIDTH = "20rem";

const HIDE: Record<"sm" | "md" | "lg", string> = {
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
};

/**
 * Tabla de datos (`.tb` del prototipo).
 *
 * Lleva **su propio scroll horizontal** para que el cuerpo de la página nunca
 * se desplace de lado, que es lo que rompe la lectura en un teléfono; las
 * sombras de los bordes (`.scroll-shadow-x`) avisan de que hay más por ver. El
 * contenedor es enfocable para poder desplazarlo con el teclado.
 *
 * Las cifras van con `.cifra` (mono y `tabular-nums`) desde quien las pinta:
 * sin eso los dígitos cambian de ancho entre filas y una columna de totales se
 * vuelve ilegible. Ver docs/brand.md § 4.
 */
const Table = <T,>({ columns, rows, rowKey, caption, minWidth = "34rem" }: Props<T>) => {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="scroll-shadow-x overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violeta"
    >
      <table
        className="w-full border-collapse text-left"
        style={{ minWidth }}
      >
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-borde-2 bg-superficie-2">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`px-[15px] py-2.5 text-[10.5px] font-bold tracking-[0.06em] whitespace-nowrap text-tenue uppercase ${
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
              className="border-b border-borde-2 transition-colors last:border-0 hover:bg-superficie-2"
            >
              {columns.map((column) => {
                const content = column.render(row);
                const isNoWrap = column.isNoWrap || column.align === "right";

                return (
                  <td
                    key={column.key}
                    className={`px-[15px] py-2.5 align-middle text-[13px] text-texto ${
                      column.align === "right" ? "text-right tabular-nums" : ""
                    } ${isNoWrap ? "whitespace-nowrap" : ""} ${column.hideBelow ? HIDE[column.hideBelow] : ""}`}
                  >
                    {column.maxWidth || column.truncate ? (
                      typeof content === "string" ? (
                        <TruncatedText maxWidth={column.maxWidth ?? DEFAULT_TRUNCATE_WIDTH}>
                          {content}
                        </TruncatedText>
                      ) : (
                        <div
                          style={{ maxWidth: column.maxWidth ?? DEFAULT_TRUNCATE_WIDTH }}
                          className="min-w-0 truncate"
                        >
                          {content}
                        </div>
                      )
                    ) : (
                      content
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default Table;
