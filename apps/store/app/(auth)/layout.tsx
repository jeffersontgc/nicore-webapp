import { ApolloWrapper } from "@nicore/data";

/**
 * Layout de las pantallas de sesión: panel de marca a la izquierda y el
 * formulario a la derecha.
 *
 * Apollo se monta aquí porque el login lo necesita, pero no en el layout raíz:
 * así una futura landing pública no arrastra el cliente al navegador.
 */
interface Props {
  children: React.ReactNode;
}

const AuthLayout = ({ children }: Props) => {
  return (
    <ApolloWrapper>
      <div className="grid min-h-screen lg:grid-cols-2">
        <aside className="hidden flex-col justify-between bg-indigo p-12 text-white lg:flex">
          <div className="flex items-center gap-2.5">
            <svg width="28" height="28" viewBox="0 0 48 48" aria-hidden="true">
              <path
                d="M10 11h6v26h-6z M32 11h6v26h-6z M16 11h5l17 25v1h-6L16 15z"
                fill="#eceefa"
                stroke="#eceefa"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <circle cx="24" cy="24" r="7" fill="#14162e" />
              <circle cx="24" cy="24" r="4.5" fill="#4a3aff" />
            </svg>
            <span className="text-base font-bold tracking-tight">Nicore</span>
          </div>

          <p className="max-w-sm text-3xl leading-tight font-bold tracking-tight text-balance">
            El núcleo de tu negocio.
          </p>

          <p className="text-sm text-white/45">
            Ventas, inventario, caja y fiado en un solo lugar.
          </p>
        </aside>

        <main className="flex items-center justify-center">{children}</main>
      </div>
    </ApolloWrapper>
  );
};

export default AuthLayout;
