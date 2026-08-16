interface Props {
  children: React.ReactNode;
  className?: string;
}

/** Contenedor con borde, sin sombra. Ver docs/brand.md. */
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
