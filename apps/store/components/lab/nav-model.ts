import {
  BarChart3,
  Boxes,
  HandCoins,
  Home,
  Package,
  ScanBarcode,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
} from "lucide-react";

export type IconComponent = React.ComponentType<{
  size?: number;
  className?: string;
  strokeWidth?: number;
}>;

export interface NavItem {
  href: string;
  label: string;
  /**
   * Alternativa para sitios estrechos, como el riel de la propuesta C.
   *
   * Es una palabra distinta, no la misma recortada: "Configuració…" se lee como
   * un fallo, mientras que "Ajustes" es una palabra entera que significa lo
   * mismo.
   */
  shortLabel?: string;
  icon: IconComponent;
  /** Solo el dueño. El vendedor no ve estos módulos. */
  ownerOnly?: boolean;
  /** Aviso numérico, como los fiados vencidos. */
  badge?: number;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

/**
 * Los once módulos del store, agrupados por lo que la persona está haciendo,
 * no por parecido técnico.
 *
 * El número importa para elegir layout: **once destinos no caben en una barra
 * inferior**, que admite cinco (Material). Cualquier propuesta tiene que
 * resolver cómo llega el usuario a los otros seis.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Operación",
    items: [
      { href: "/dashboard", label: "Inicio", icon: Home },
      { href: "/pos", label: "Vender", icon: ScanBarcode },
      { href: "/caja", label: "Caja", icon: Wallet },
    ],
  },
  {
    title: "Mercadería",
    items: [
      { href: "/catalogo", label: "Catálogo", icon: Package },
      { href: "/inventario", label: "Inventario", icon: Boxes },
      { href: "/compras", label: "Compras", icon: ShoppingCart, ownerOnly: true },
      {
        href: "/proveedores",
        label: "Proveedores",
        shortLabel: "Provee.",
        icon: Truck,
        ownerOnly: true,
      },
    ],
  },
  {
    title: "Clientes",
    items: [
      { href: "/clientes", label: "Clientes", icon: Users },
      { href: "/fiado", label: "Fiado", icon: HandCoins, badge: 7 },
    ],
  },
  {
    title: "Negocio",
    items: [
      { href: "/reportes", label: "Reportes", icon: BarChart3, ownerOnly: true },
      {
        href: "/config",
        label: "Configuración",
        shortLabel: "Ajustes",
        icon: Settings,
        ownerOnly: true,
      },
    ],
  },
];

export const ALL_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

/**
 * Los cinco de la barra inferior.
 *
 * Salen de lo que un vendedor toca en un turno: vender, cobrar, consultar un
 * precio, ver quién debe. El quinto es la puerta al resto.
 */
export const BOTTOM_BAR_KEYS = ["/dashboard", "/catalogo", "/pos", "/fiado"];
