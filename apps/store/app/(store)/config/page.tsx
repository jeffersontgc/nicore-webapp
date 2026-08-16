import type { Metadata } from "next";
import Link from "next/link";
import { Building2, ChevronRight, Store, Users, Wallet } from "lucide-react";

export const metadata: Metadata = { title: "Configuración · Nicore" };

interface Section {
  href: string;
  label: string;
  detail: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  ready: boolean;
}

/**
 * `ready` marca lo que ya se puede usar.
 *
 * Se enseña igual lo que falta, con su aviso: esconderlo dejaría al dueño sin
 * saber que la aplicación va a cubrirlo, y es lo que hacía que las sucursales
 * parecieran no existir.
 */
const SECTIONS: Section[] = [
  {
    href: "/config/sucursales",
    label: "Sucursales",
    detail: "Abrir, cerrar y configurar cada local. Casa matriz y códigos.",
    icon: Building2,
    ready: true,
  },
  {
    href: "/config/cajas",
    label: "Cajas",
    detail: "Las cajas registradoras de cada sucursal.",
    icon: Wallet,
    ready: false,
  },
  {
    href: "/config/usuarios",
    label: "Usuarios",
    detail: "Quién entra a la tienda y con qué permisos.",
    icon: Users,
    ready: false,
  },
  {
    href: "/config",
    label: "Datos de la tienda",
    detail: "Nombre, razón social, RUC y ajustes de operación.",
    icon: Store,
    ready: false,
  },
];

const ConfigPage = () => {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Configuración
        </h1>
        <p className="text-[15px] text-tenue">
          Tienda, sucursales, usuarios y ajustes de operación.
        </p>
      </header>

      <ul className="grid gap-3 sm:grid-cols-2">
        {SECTIONS.map(({ href, label, detail, icon: Icon, ready }) => {
          const inner = (
            <>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-campo bg-superficie-2 text-tenue">
                <Icon size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="text-[15px] font-semibold text-texto">
                    {label}
                  </span>
                  {ready ? null : (
                    <span className="rounded-full bg-aviso/15 px-2 py-0.5 text-[11px] font-semibold text-aviso">
                      Pendiente
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-sm text-tenue">{detail}</span>
              </span>
              {ready ? (
                <ChevronRight
                  size={17}
                  aria-hidden="true"
                  className="shrink-0 self-center text-tenue"
                />
              ) : null}
            </>
          );

          return (
            <li key={label}>
              {ready ? (
                <Link
                  href={href}
                  className="flex gap-3 rounded-tarjeta border border-borde bg-superficie p-4 transition-colors hover:border-violeta/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                >
                  {inner}
                </Link>
              ) : (
                <div className="flex gap-3 rounded-tarjeta border border-borde bg-superficie p-4 opacity-60">
                  {inner}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default ConfigPage;
