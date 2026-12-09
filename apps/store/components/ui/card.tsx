interface Props {
  children: React.ReactNode;
  className?: string;
}

/**
 * Bloque del prototipo (`.blk`): fondo de superficie, borde, radio de 14 px y
 * la sombra más suave.
 *
 * Sin `overflow-hidden` a propósito: un menú desplegable que nazca dentro de la
 * tarjeta se recortaría. Quien lleve una tabla a sangre usa `Section` con
 * `flush`.
 */
const Card = ({ children, className = "" }: Props) => {
  return (
    <div
      className={`rounded-tarjeta border border-borde bg-superficie shadow-sm ${className}`}
    >
      {children}
    </div>
  );
};

export default Card;
