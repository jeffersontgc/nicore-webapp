import type { Metadata } from "next";
import Link from "next/link";
import {
  Building2,
  ChevronRight,
  Landmark,
  MonitorSmartphone,
  Palette,
  Store,
  Tags,
  Users,
  Wallet,
} from "lucide-react";

export const metadata: Metadata = { title: "Configuración · Nicore" };

interface Section {
  href: string;
  label: string;
  detail: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

/**
 * Las cuatro secciones, y las cuatro entran.
 *
 * Antes había un `ready` que ponía en gris lo que faltaba. Se quitó porque
 * dejó de ser cierto de la peor manera: Cajas estaba escrita y funcionando, y la
 * tarjeta seguía marcada como pendiente y sin enlace, así que la pantalla
 * existía y no había forma de llegar a ella. Y «Datos de la tienda» enlazaba a
 * `/settings`, es decir a sí misma.
 *
 * Una lista de secciones no necesita saber qué está hecho: si una sección no
 * está lista, no se pone en la lista.
 */
const SECTIONS: Section[] = [
  {
    href: "/settings/general-info",
    label: "Datos de la tienda",
    detail:
      "Nombre, razón social, RUC y cómo opera: si se fía, con qué límite y si se comisiona.",
    icon: Store,
  },
  {
    href: "/settings/fiscal-profile",
    label: "Perfil fiscal",
    detail: "Régimen ante la DGI, categoría, retenciones y municipio.",
    icon: Landmark,
  },
  {
    href: "/settings/branches",
    label: "Sucursales",
    detail: "Abrir, cerrar y configurar cada local. Casa matriz y códigos.",
    icon: Building2,
  },
  {
    href: "/settings/cash-registers",
    label: "Cajas",
    detail: "Las cajas registradoras de cada sucursal.",
    icon: Wallet,
  },
  {
    href: "/settings/devices",
    label: "Aparatos del mostrador",
    detail:
      "La impresora de tickets, el lector de códigos, la báscula y la gaveta.",
    icon: MonitorSmartphone,
  },
  {
    href: "/settings/branding",
    label: "Personalización",
    detail:
      "Los colores y la letra de tu tienda. Se ven mientras los elegís, en toda la aplicación.",
    icon: Palette,
  },
  {
    href: "/settings/pos",
    label: "Plantillas del punto de venta",
    detail:
      "Cómo se ve el mostrador. Seis disposiciones que hacen lo mismo; cambia dónde está cada cosa.",
    icon: MonitorSmartphone,
  },
  {
    href: "/settings/catalogs",
    label: "Catálogos",
    detail:
      "Con qué se cobra, con qué impuesto y con qué precios. Nada se borra: se retira.",
    icon: Tags,
  },
  {
    href: "/settings/users",
    label: "Usuarios",
    detail: "Quién entra a la tienda, con qué rol, y a quién se le quita.",
    icon: Users,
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
          Tienda, sucursales, cajas y quién tiene acceso.
        </p>
      </header>

      {/* `items-stretch` en la rejilla y `h-full` en el enlace: sin los dos, la
          tarjeta se ajusta a su texto y las de una línea quedan más bajas que
          las de dos. La fila se ve dentada y los bordes no alinean. */}
      <ul className="grid items-stretch gap-3 sm:grid-cols-2">
        {SECTIONS.map(({ href, label, detail, icon: Icon }) => (
          <li key={label}>
            <Link
              href={href}
              className="flex h-full gap-3 rounded-tarjeta border border-borde bg-superficie p-4 transition-colors hover:border-violeta/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
            >
              <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-campo bg-superficie-2 text-tenue">
                <Icon size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-texto">
                  {label}
                </span>
                <span className="mt-0.5 block text-sm text-tenue">
                  {detail}
                </span>
              </span>
              <ChevronRight
                size={17}
                aria-hidden="true"
                className="mt-3 shrink-0 self-start text-tenue"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default ConfigPage;
