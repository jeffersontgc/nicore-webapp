import { TriangleAlert } from "lucide-react";

interface Props {
  title: string;
  children?: React.ReactNode;
}

/** Aviso ámbar dentro de la pantalla de impuestos. */
const TaxNotice = ({ title, children }: Props) => {
  return (
    <div
      role="note"
      className="flex gap-2.5 rounded-tarjeta border border-aviso/30 bg-aviso-suave px-4 py-3 text-sm"
    >
      <TriangleAlert size={17} aria-hidden="true" className="mt-px shrink-0 text-aviso-texto" />
      <div className="min-w-0 space-y-1">
        <p className="font-semibold text-texto">{title}</p>
        {children ? <div className="text-tenue">{children}</div> : null}
      </div>
    </div>
  );
};

export default TaxNotice;
