interface Props {
  amount: number;
  currency?: string;
  /** Sin decimales, para cifras grandes de tablero. */
  compact?: boolean;
  className?: string;
}

/**
 * Formatea un monto.
 *
 * Es un componente y no una función de formato a propósito: garantiza que todo
 * monto de la app lleve moneda y cifras tabulares sin depender de que quien
 * escriba la pantalla se acuerde. Ver docs/standards.md.
 */
const Money = ({
  amount,
  currency = "C$",
  compact = false,
  className = "",
}: Props) => {
  const formatted: string = new Intl.NumberFormat("es-NI", {
    minimumFractionDigits: compact ? 0 : 2,
    maximumFractionDigits: compact ? 0 : 2,
  }).format(amount);

  return (
    <span className={`cifra whitespace-nowrap ${className}`}>
      <span className="text-tenue">{currency}</span> {formatted}
    </span>
  );
};

export default Money;
