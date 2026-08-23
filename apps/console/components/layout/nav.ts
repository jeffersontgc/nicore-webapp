import {
  Boxes,
  Building2,
  ChartColumn,
  CreditCard,
  HandCoins,
  LayoutDashboard,
  Printer,
  Receipt,
  ScrollText,
  TriangleAlert,
  Users,
} from "lucide-react";

import type { NavGroup } from "@/types/layout";

/**
 * Navegación del console, agrupada por **tarea** y no por entidad.
 *
 * El día del superadministrador es: mirar quién debe, salir a cobrar, registrar
 * el pago. Por eso Cobranza es su propio bloque y Mora va primero dentro de él:
 * es la pantalla que dispara la suspensión y el motivo de que exista el módulo.
 *
 * No hay entrada de Suscripciones: la suscripción es uno a uno con la tienda y
 * vive en su detalle. Un listado aparte sería la misma tabla con otro nombre, y
 * obligaría a elegir cuál abrir sin criterio.
 *
 * Los contadores (`badge`) llegan por props desde la barra, no se declaran
 * aquí: dependen de datos y esto es un catálogo estático.
 */
export const NAV: NavGroup[] = [
  {
    items: [{ href: "/dashboard", label: "Inicio", icon: LayoutDashboard }],
  },
  {
    title: "Cartera",
    items: [
      { href: "/tiendas", label: "Tiendas", icon: Building2 },
      { href: "/planes", label: "Planes", icon: CreditCard },
    ],
  },
  {
    title: "Cobranza",
    items: [
      { href: "/mora", label: "Mora", icon: TriangleAlert, badgeTone: "aviso" },
      { href: "/cobranza", label: "Cargos y pagos", icon: Receipt },
      { href: "/recaudacion", label: "Recaudación", icon: HandCoins },
    ],
  },
  {
    title: "Plataforma",
    items: [
      { href: "/catalogos", label: "Catálogos", icon: Boxes },
      { href: "/dispositivos", label: "Hardware", icon: Printer },
      { href: "/usuarios", label: "Usuarios", icon: Users },
      { href: "/auditoria", label: "Auditoría", icon: ScrollText },
      { href: "/reportes", label: "Reportes", icon: ChartColumn },
    ],
  },
];
