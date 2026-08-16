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
  icon: IconComponent;
  /**
   * Solo para el dueño.
   *
   * Ocultarlo es **cosmética**: la frontera real la impone el backend en cada
   * consulta con `StoreOwnerGuard`. Aquí solo se evita ofrecerle a un vendedor
   * una puerta que se le va a cerrar en la cara.
   */
  ownerOnly?: boolean;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

/**
 * Catálogo estático de la navegación de la tienda.
 *
 * Se agrupa **por lo que la persona está haciendo**, no por parecido técnico:
 * quien abre "Compras" está pensando en mercadería, igual que quien abre
 * "Inventario", aunque una sea un documento y la otra un saldo.
 *
 * Los contadores no viven aquí: dependen de datos y esto es un catálogo. Un
 * número inventado en la barra es peor que ninguno.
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
        icon: Truck,
        ownerOnly: true,
      },
    ],
  },
  {
    title: "Clientes",
    items: [
      { href: "/clientes", label: "Clientes", icon: Users },
      { href: "/fiado", label: "Fiado", icon: HandCoins },
    ],
  },
  {
    title: "Negocio",
    items: [
      { href: "/reportes", label: "Reportes", icon: BarChart3, ownerOnly: true },
      { href: "/config", label: "Configuración", icon: Settings, ownerOnly: true },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap(
  (group) => group.items,
);

/**
 * Si la ruta actual cae dentro de un módulo.
 *
 * Compara el prefijo y no la igualdad: estando en `/tiendas/abc/limites` el
 * módulo activo sigue siendo el de `/tiendas`, y marcar solo la coincidencia
 * exacta dejaría la barra sin nada resaltado en cuanto se entra a un detalle.
 */
export const isActivePath = (pathname: string, href: string): boolean =>
  pathname === href || pathname.startsWith(`${href}/`);
