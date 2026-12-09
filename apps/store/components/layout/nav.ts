import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  ClipboardList,
  CreditCard,
  HandCoins,
  Home,
  IdCard,
  Landmark,
  Package,
  Percent,
  Receipt,
  ScanBarcode,
  ScrollText,
  Settings,
  ShoppingCart,
  Truck,
  Undo2,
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
 * **Cubre los 19 resolvers con alcance de tienda que expone el backend.** La
 * lista salió de auditarlo módulo a módulo, no de suponer: faltaban ocho
 * —gastos, empleados, comisiones, entregas, contabilidad, tipo de cambio, mi
 * plan y auditoría— y estaban invisibles aunque su API existiera desde el
 * principio.
 *
 * `attachments` y `notifications` no aparecen a propósito: son transversales,
 * se usan desde dentro de otras pantallas y el timbre de la cabecera.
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
      { href: "/cash", label: "Caja", icon: Wallet },
      { href: "/returns", label: "Devoluciones", icon: Undo2 },
    ],
  },
  {
    title: "Mercadería",
    items: [
      { href: "/catalog", label: "Catálogo", icon: Package },
      { href: "/inventory", label: "Inventario", icon: Boxes },
      { href: "/purchases", label: "Compras", icon: ShoppingCart, ownerOnly: true },
      {
        href: "/suppliers",
        label: "Proveedores",
        icon: Truck,
        ownerOnly: true,
      },
    ],
  },
  {
    title: "Clientes",
    items: [
      { href: "/customers", label: "Clientes", icon: Users },
      { href: "/store-credit", label: "Fiado", icon: HandCoins },
      { href: "/deliveries", label: "Entregas", icon: Truck },
    ],
  },
  {
    title: "Dinero",
    items: [
      { href: "/expenses", label: "Gastos", icon: Receipt, ownerOnly: true },
      {
        href: "/exchange-rates",
        label: "Tipo de cambio",
        icon: ArrowLeftRight,
      },
      {
        href: "/accounting",
        label: "Contabilidad",
        icon: ScrollText,
        ownerOnly: true,
      },
      { href: "/taxes", label: "Impuestos", icon: Landmark, ownerOnly: true },
    ],
  },
  {
    title: "Personal",
    items: [
      { href: "/staff", label: "Empleados", icon: IdCard, ownerOnly: true },
      {
        href: "/commissions",
        label: "Comisiones",
        icon: Percent,
        ownerOnly: true,
      },
    ],
  },
  {
    title: "Negocio",
    items: [
      { href: "/reports", label: "Reportes", icon: BarChart3, ownerOnly: true },
      { href: "/audit", label: "Auditoría", icon: ClipboardList, ownerOnly: true },
      { href: "/billing", label: "Mi plan", icon: CreditCard, ownerOnly: true },
      { href: "/settings", label: "Configuración", icon: Settings, ownerOnly: true },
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
