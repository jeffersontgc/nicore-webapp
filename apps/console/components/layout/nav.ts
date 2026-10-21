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
      { href: "/stores", label: "Tiendas", icon: Building2 },
      { href: "/plans", label: "Planes", icon: CreditCard },
    ],
  },
  {
    title: "Cobranza",
    items: [
      { href: "/overdue", label: "Mora", icon: TriangleAlert, badgeTone: "aviso" },
      { href: "/billing", label: "Cargos y pagos", icon: Receipt },
      { href: "/revenue", label: "Recaudación", icon: HandCoins },
    ],
  },
  {
    title: "Plataforma",
    items: [
      { href: "/catalogs", label: "Catálogos", icon: Boxes },
      { href: "/devices", label: "Hardware", icon: Printer },
      { href: "/users", label: "Usuarios", icon: Users },
      { href: "/audit", label: "Auditoría", icon: ScrollText },
      { href: "/reports", label: "Reportes", icon: ChartColumn },
    ],
  },
];
