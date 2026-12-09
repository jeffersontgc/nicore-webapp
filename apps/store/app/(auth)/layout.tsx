import { ApolloWrapper } from "@nicore/data";
import { Boxes, HandCoins, ScanBarcode } from "lucide-react";

import Logo from "@/components/layout/logo";

/**
 * Layout de las pantallas de sesión: panel de marca a la izquierda y el
 * formulario a la derecha.
 *
 * Apollo se monta aquí porque el login lo necesita, pero no en el layout raíz:
 * así una futura landing pública no arrastra el cliente al navegador.
 *
 * El panel de marca **desaparece por debajo de `lg`**, y no se apila encima del
 * formulario. En un teléfono el dueño ya sabe qué aplicación abrió; lo que
 * necesita es el campo de correo sin tener que desplazar. Para que la pantalla
 * no quede como un formulario desnudo, la marca reaparece en pequeño dentro de
 * la columna del formulario.
 */
interface Props {
  children: React.ReactNode;
}

interface Highlight {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  detail: string;
}

/**
 * Lo que se enseña son las tres cosas que hace el producto, no adjetivos.
 * El fiado y el arqueo de caja van aquí a propósito: son la ventaja real frente
 * al software importado (docs/brand.md, sección 1).
 */
const HIGHLIGHTS: Highlight[] = [
  {
    icon: ScanBarcode,
    title: "Cobrá en segundos",
    detail: "Con lector de código o buscando el producto por nombre.",
  },
  {
    icon: Boxes,
    title: "Inventario al día",
    detail: "El stock baja solo con cada venta, en todas tus sucursales.",
  },
  {
    icon: HandCoins,
    title: "Fiado y caja cuadrada",
    detail: "Quién debe cuánto, y el arqueo listo a la hora de cerrar.",
  },
];

const AuthLayout = ({ children }: Props) => {
  return (
    <ApolloWrapper>
      <div className="grid min-h-dvh lg:grid-cols-2">
        <aside className="relative hidden overflow-hidden bg-indigo text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
          {/* Resplandor violeta: da profundidad al índigo plano sin meter una
              foto de archivo, que envejece mal y pesa. Decorativo y detrás de
              todo, así que no toca el contraste del texto. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-40 -left-28 h-[34rem] w-[34rem] rounded-full bg-violeta/30 blur-[130px]"
          />
          {/* Retícula tenue, la del cuaderno de cuentas. Va enmascarada para
              que se desvanezca hacia abajo: a opacidad plana las líneas se leen
              como una hoja de cálculo y compiten con el texto justo donde está
              el mensaje. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.05]"
            style={{
              backgroundImage:
                "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
              backgroundSize: "64px 64px",
              maskImage:
                "radial-gradient(120% 80% at 78% 0%, #000 0%, transparent 68%)",
              WebkitMaskImage:
                "radial-gradient(120% 80% at 78% 0%, #000 0%, transparent 68%)",
            }}
          />

          <div className="relative">
            <Logo tone="dark" size={30} />
          </div>

          <div className="relative max-w-md">
            <h2 className="text-4xl leading-[1.1] font-[660] tracking-[-0.034em] text-balance xl:text-5xl">
              El núcleo de tu negocio.
            </h2>

            <ul className="mt-10 space-y-6">
              {HIGHLIGHTS.map(({ icon: Icon, title, detail }) => (
                <li key={title} className="flex gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-campo bg-white/10 text-white">
                    <Icon size={19} />
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-[13.5px] font-[640] tracking-[-0.014em]">{title}</p>
                    {/* 70 % de blanco sobre índigo pasa de 4.5:1; el 45 % que
                        se usaba antes se queda en el borde. */}
                    <p className="text-[13px] leading-relaxed text-white/70">
                      {detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <p className="relative text-sm text-white/55">
            Hecho en Nicaragua, para negocios de Nicaragua.
          </p>
        </aside>

        {/* El relleno vertical cede en pantallas bajas —un teléfono en
            apaisado son 390 px de alto— para que el formulario entre sin tener
            que desplazar hasta el botón. */}
        <main className="flex items-center justify-center px-6 py-12 pb-[max(3rem,env(safe-area-inset-bottom))] [@media(max-height:560px)]:py-6 sm:px-10">
          <div className="w-full max-w-[26rem] motion-safe:animate-[auth-in_280ms_ease-out]">
            {/* La marca solo aquí abajo de `lg`: arriba ya la lleva el panel. */}
            <div className="mb-8 [@media(max-height:560px)]:mb-5 lg:hidden">
              <Logo tone="light" size={30} />
            </div>

            {children}
          </div>
        </main>
      </div>
    </ApolloWrapper>
  );
};

export default AuthLayout;
