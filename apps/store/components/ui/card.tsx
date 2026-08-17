interface Props {
  children: React.ReactNode;
  className?: string;
}

/**
 * Contenedor con borde, sin sombra.
 *
 * La separación va con borde y no con sombra: una interfaz de datos con sombra
 * en cada tarjeta se ve sucia y cuesta más de leer. Ver docs/brand.md § 6.
 */
const Card = ({ children, className = "" }: Props) => {
  return (
    <div
      className={`rounded-tarjeta border border-borde bg-superficie ${className}`}
    >
      {children}
    </div>
  );
};

export default Card;
