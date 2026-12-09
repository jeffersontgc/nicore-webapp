interface PageHeaderProps {
  title: React.ReactNode;
  /** Chips de estado junto al título (`StatusChip`). */
  badges?: React.ReactNode;
  description?: React.ReactNode;
  /** Botones de la cabecera. Pásalos como hijos directos (fragmento de `Button`). */
  actions?: React.ReactNode;
}

/**
 * Cabecera de página (`.hd` del prototipo): h1 de 23 px y subtítulo.
 *
 * En móvil las acciones bajan debajo y se reparten en una grilla de 2
 * columnas con el ancho completo; si el número es impar, la última ocupa las
 * dos columnas para que no quede un botón huérfano a medias.
 */
const PageHeader = ({ title, badges, description, actions }: PageHeaderProps) => {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-4">
      <div className="min-w-0 space-y-1">
        {badges ? (
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="break-words text-[23px] leading-tight font-[660] tracking-[-0.028em] text-texto">
              {title}
            </h1>
            {badges}
          </div>
        ) : (
          <h1 className="break-words text-[23px] leading-tight font-[660] tracking-[-0.028em] text-texto">
            {title}
          </h1>
        )}
        {description ? (
          <p className="max-w-[62ch] text-[13.5px] text-tenue">{description}</p>
        ) : null}
      </div>

      {actions ? (
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end max-sm:[&>*]:w-full max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
          {actions}
        </div>
      ) : null}
    </header>
  );
};

export default PageHeader;
