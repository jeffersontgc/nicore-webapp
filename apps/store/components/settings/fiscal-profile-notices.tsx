import Link from "next/link";
import { Info, TriangleAlert } from "lucide-react";

interface FiscalProfileNoticesProps {
  isRegimeUndeclared: boolean;
  isTaxIdValid: boolean;
}

/** Los avisos de arriba: régimen sin declarar y RUC con formato inválido. */
const FiscalProfileNotices = ({
  isRegimeUndeclared,
  isTaxIdValid,
}: FiscalProfileNoticesProps) => {
  return (
    <>
      {isRegimeUndeclared ? (
        <p
          role="status"
          className="flex gap-2.5 rounded-campo border border-aviso/40 bg-aviso-suave px-3.5 py-3 text-sm text-texto"
        >
          <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          Todavía no declaraste tu régimen ante la DGI. Elegilo abajo para
          completar el perfil.
        </p>
      ) : null}

      {isTaxIdValid ? null : (
        <p
          role="alert"
          className="flex gap-2.5 rounded-campo border border-error/30 bg-error-suave px-3.5 py-3 text-sm text-texto"
        >
          <TriangleAlert
            size={16}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-error-texto"
          />
          <span>
            El RUC guardado no tiene el formato de 14 caracteres.{" "}
            <Link
              href="/settings/general-info"
              className="font-semibold underline underline-offset-2"
            >
              Corregilo en Datos de la tienda
            </Link>
            .
          </span>
        </p>
      )}
    </>
  );
};

export default FiscalProfileNotices;
