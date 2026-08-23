import {
  Banknote,
  BookOpen,
  Building2,
  CalendarRange,
  FileSpreadsheet,
  Landmark,
  LayoutList,
  ListTree,
  MonitorSmartphone,
  Palette,
  Plus,
  Scale,
  ScanBarcode,
  Store,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";

import { ALL_NAV_ITEMS, type IconComponent } from "@/components/layout/nav";

/**
 * Los sitios y las acciones que ofrece `Ctrl + K`.
 *
 * Van en su propio archivo y no dentro del componente porque son **datos**: una
 * lista que crece cada vez que se añade una pantalla, y que no debería obligar
 * a abrir un componente de cuatrocientas líneas para añadirle una fila.
 */

export interface PaletteEntry {
  id: string;
  label: string;
  /** Palabras por las que también se encuentra. No se ven. */
  keywords: string;
  href: string;
  icon: IconComponent;
  hint?: string;
}

/**
 * Las subpáginas.
 *
 * `ALL_NAV_ITEMS` solo trae los veinte módulos de primer nivel, y la mitad de
 * lo que alguien busca está un nivel más abajo: el balance de comprobación, el
 * plan de cuentas, los permisos del personal. Sin esto, «comprobación» no
 * encuentra nada y hay que llegar por dos menús.
 */
export const SUBPAGES: PaletteEntry[] = [
  // Contabilidad
  {
    id: "p-conta-resumen",
    label: "Contabilidad · Resumen",
    keywords: "contabilidad resumen libros cuadra",
    href: "/contabilidad",
    icon: LayoutList,
  },
  {
    id: "p-conta-diario",
    label: "Libro diario",
    keywords: "contabilidad diario asientos",
    href: "/contabilidad",
    icon: BookOpen,
  },
  {
    id: "p-conta-mayor",
    label: "Libro mayor",
    keywords: "contabilidad mayor cuenta saldo",
    href: "/contabilidad",
    icon: ListTree,
  },
  {
    id: "p-conta-comprobacion",
    label: "Balance de comprobación",
    keywords: "contabilidad comprobacion balanza sumas saldos cuadra",
    href: "/contabilidad",
    icon: Scale,
  },
  {
    id: "p-conta-resultados",
    label: "Estado de resultados",
    keywords: "contabilidad resultados utilidad margen ganancia perdida",
    href: "/contabilidad",
    icon: TrendingUp,
  },
  {
    id: "p-conta-balance",
    label: "Balance general",
    keywords: "contabilidad balance general activo pasivo patrimonio",
    href: "/contabilidad",
    icon: FileSpreadsheet,
  },
  {
    id: "p-conta-cuentas",
    label: "Plan de cuentas",
    keywords: "contabilidad plan cuentas catalogo contable",
    href: "/contabilidad",
    icon: Building2,
  },
  {
    id: "p-conta-bancos",
    label: "Bancos y conciliación",
    keywords: "contabilidad bancos conciliacion cuenta bancaria",
    href: "/contabilidad",
    icon: Landmark,
  },
  {
    id: "p-conta-periodos",
    label: "Períodos contables",
    keywords: "contabilidad periodos cierre mes",
    href: "/contabilidad",
    icon: CalendarRange,
  },

  // Configuración
  {
    id: "p-config-datos",
    label: "Datos de la tienda",
    keywords: "configuracion datos negocio nombre direccion",
    href: "/config/datos",
    icon: Store,
  },
  {
    id: "p-config-dispositivos",
    label: "Aparatos del mostrador",
    keywords:
      "configuracion dispositivos impresora ticket lector codigos bascula gaveta bluetooth usb",
    href: "/config/dispositivos",
    icon: MonitorSmartphone,
  },
  {
    id: "p-config-personalizacion",
    label: "Personalización",
    keywords: "configuracion colores letra tipografia fondo tema oscuro marca",
    href: "/config/personalizacion",
    icon: Palette,
  },
  {
    id: "p-config-catalogos",
    label: "Impuestos, precios y formas de cobro",
    keywords: "configuracion catalogos impuesto iva lista precios pago metodo",
    href: "/config/catalogos",
    icon: Banknote,
  },
  {
    id: "p-config-usuarios",
    label: "Quién entra a la tienda",
    keywords: "configuracion usuarios acceso vendedor permisos",
    href: "/config/usuarios",
    icon: Users,
  },
  {
    id: "p-config-cajas",
    label: "Cajas registradoras",
    keywords: "configuracion cajas registradora turno",
    href: "/config/cajas",
    icon: Wallet,
  },
  {
    id: "p-config-pos",
    label: "Plantilla del mostrador",
    keywords: "configuracion punto de venta plantilla disposicion",
    href: "/config/punto-de-venta",
    icon: ScanBarcode,
  },
  {
    id: "p-config-sucursales",
    label: "Sucursales",
    keywords: "configuracion sucursales branch",
    href: "/config/sucursales",
    icon: Building2,
  },
];

/**
 * Las acciones.
 *
 * Es lo que separa una paleta de comandos de un buscador: no solo llevar a un
 * sitio, sino **empezar la tarea**. Todas son navegaciones con intención —a la
 * pantalla que ya sabe abrir su propio diálogo— y no mutaciones desde acá:
 * disparar un cambio desde un cuadro de búsqueda, sin ver el contexto ni poder
 * confirmarlo, es la forma más rápida de hacer algo que no se quería.
 */
export const ACTIONS: PaletteEntry[] = [
  {
    id: "a-vender",
    label: "Nueva venta",
    keywords: "vender cobrar mostrador punto de venta pos nueva",
    hint: "Abre el mostrador",
    href: "/pos",
    icon: ScanBarcode,
  },
  {
    id: "a-caja",
    label: "Abrir o cerrar la caja",
    keywords: "caja turno abrir cerrar arqueo corte",
    hint: "Abre la caja del día",
    href: "/caja",
    icon: Wallet,
  },
  {
    id: "a-cliente",
    label: "Nuevo cliente",
    keywords: "cliente nuevo alta agregar registrar",
    href: "/clientes?nuevo=1",
    icon: Plus,
  },
  {
    id: "a-producto",
    label: "Nuevo producto",
    keywords: "producto nuevo alta agregar articulo",
    href: "/catalogo?nuevo=1",
    icon: Plus,
  },
  {
    id: "a-gasto",
    label: "Anotar un gasto",
    keywords: "gasto nuevo anotar registrar pago",
    href: "/gastos?nuevo=1",
    icon: Plus,
  },
  {
    id: "a-tasa",
    label: "Registrar la tasa del día",
    keywords: "tasa cambio dolar tipo de cambio registrar",
    href: "/tipo-de-cambio",
    icon: TrendingUp,
  },
  {
    id: "a-contabilizar",
    label: "Contabilizar lo pendiente",
    keywords: "contabilizar asentar pendiente libro contabilidad",
    href: "/contabilidad",
    icon: BookOpen,
  },
  {
    id: "a-fiado",
    label: "Ver a quién hay que cobrarle",
    keywords: "fiado cobrar deudores cartera morosos",
    href: "/fiado",
    icon: Banknote,
  },
];

/** Los módulos de primer nivel, tal como salen del menú. */
export const MODULES: PaletteEntry[] = ALL_NAV_ITEMS.map((item) => ({
  id: "m" + item.href,
  label: item.label,
  keywords: item.label,
  href: item.href,
  icon: item.icon,
}));

/**
 * Sin acentos y en minúscula.
 *
 * Nadie escribe «Doña» con la eñe ni «comprobación» con tilde cuando está
 * buscando: se teclea rápido y se espera que aparezca igual.
 */
export const normalize = (value: string): string =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
