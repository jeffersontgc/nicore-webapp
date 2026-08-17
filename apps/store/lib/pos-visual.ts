/**
 * Lo visual del punto de venta que no es un componente.
 *
 * Vive fuera de los componentes por lo mismo que `audit-labels.ts`: el tinte de
 * una categoría y el nombre de una forma de pago se usan en la rejilla, en el
 * carrito y en el ticket, y tres copias divergen a la primera.
 */

/** Formas de pago, con el nombre que usa el cajero. */
export const PAYMENT_LABEL: Record<string, string> = {
  CASH: "Efectivo",
  CARD: "Tarjeta",
  BANK_TRANSFER: "Transferencia",
  MOBILE_PAYMENT: "Pago móvil",
  CHECK: "Cheque",
  CREDIT: "Fiado",
  OTHER: "Otro",
};

/**
 * Glifo por categoría, para cuando el producto no tiene foto.
 *
 * `products.image_url` existe en el modelo pero hoy está vacío en todo el
 * catálogo. Un respaldo con el glifo de su familia y un tinte propio deja la
 * rejilla legible por bloques —el ojo encuentra "lo eléctrico" antes de leer un
 * nombre— sin fingir una foto que no hay.
 *
 * La coincidencia es por palabra dentro del nombre de la categoría, no por
 * igualdad: las categorías las escribe cada tienda y nadie va a acertar el
 * nombre exacto.
 */
interface Family {
  keywords: string[];
  glyph: string;
  light: [string, string];
  dark: [string, string];
}

const FAMILIES: Family[] = [
  {
    keywords: [
      "bebida",
      "gaseosa",
      "refresco",
      "jugo",
      "agua",
      "cerveza",
      "licor",
    ],
    glyph: "M8 2h8l-1 6 3 3v11H6V11l3-3z",
    light: ["#E4F1FB", "#0369A1"],
    dark: ["#122B3D", "#38BDF8"],
  },
  {
    keywords: [
      "abarrote",
      "grano",
      "aliment",
      "comida",
      "lácteo",
      "lacteo",
      "pan",
    ],
    glyph:
      "M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.3 7 12 12l8.7-5M12 22V12",
    light: ["#FEF3E2", "#B45309"],
    dark: ["#3A2C12", "#FBBF24"],
  },
  {
    keywords: [
      "eléctric",
      "electric",
      "luz",
      "foco",
      "cable",
      "energía",
      "energia",
    ],
    glyph: "M4 14h7l-1 8 10-12h-7l1-8z",
    light: ["#FFF7DB", "#A16207"],
    dark: ["#33290D", "#FDE047"],
  },
  {
    keywords: ["herramient", "ferreter", "tornill", "clavo"],
    glyph:
      "m15 12-8.5 8.5a2.12 2.12 0 1 1-3-3L12 9M17.64 15 22 10.64m-1.09 1.06 1.4-1.4a2 2 0 0 0 0-2.82l-4.34-4.34a2 2 0 0 0-2.82 0l-1.4 1.4",
    light: ["#E6F4EC", "#15803D"],
    dark: ["#123024", "#4ADE80"],
  },
  {
    keywords: ["pintura", "brocha", "thinner", "color"],
    glyph: "M12 22a7 7 0 0 0 7-7c0-5-7-13-7-13S5 10 5 15a7 7 0 0 0 7 7z",
    light: ["#FCE9EC", "#BE1D3A"],
    dark: ["#3A1620", "#F87171"],
  },
  {
    keywords: ["fontaner", "tuber", "pvc", "agua", "plomer"],
    glyph: "M3 9h18v6H3zM7 7v10M17 7v10",
    light: ["#E9F4F6", "#0E7490"],
    dark: ["#0F2C33", "#22D3EE"],
  },
  {
    keywords: ["construc", "cemento", "bloque", "arena"],
    glyph: "M3 7h18M3 12h18M3 17h18M8 7v5M16 12v5",
    light: ["#EDEAFE", "#4A3AFF"],
    dark: ["#242552", "#9C93FF"],
  },
  {
    keywords: ["limpieza", "hogar", "aseo", "detergente"],
    glyph: "M3 21h18M6 21V9l6-6 6 6v12M10 21v-6h4v6",
    light: ["#EAF3EC", "#4D7C0F"],
    dark: ["#1B2A16", "#A3E635"],
  },
];

const FALLBACK: Omit<Family, "keywords"> = {
  glyph: "M12 3l9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v9",
  light: ["#EEF0F6", "#475069"],
  dark: ["#232640", "#9AA0C4"],
};

const familyOf = (categoryName: string): Omit<Family, "keywords"> => {
  const text = categoryName.toLowerCase();
  return (
    FAMILIES.find((f) => f.keywords.some((k) => text.includes(k))) ?? FALLBACK
  );
};

export interface Portrait {
  glyph: string;
  background: string;
  ink: string;
}

/** El retrato de una categoría, ya resuelto para el tema en curso. */
export const portraitOf = (
  categoryName: string,
  isDark: boolean,
): Portrait => {
  const family = familyOf(categoryName);
  const [background, ink] = isDark ? family.dark : family.light;
  return { glyph: family.glyph, background, ink };
};

/** Si el navegador está pintando en oscuro ahora mismo. */
export const isDarkTheme = (): boolean => {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(prefers-color-scheme: dark)").matches &&
    document.documentElement.dataset.theme !== "light"
  );
};

/** `C$ 1,105.50`. Para donde no encaja el componente `Money`. */
export const formatCordobas = (value: number, symbol = "C$"): string =>
  `${symbol} ${value.toLocaleString("es-NI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

/** Cantidades con hasta tres decimales: se vende 1,5 lb de arroz. */
export const formatQuantity = (value: number): string =>
  value.toLocaleString("es-NI", { maximumFractionDigits: 3 });

/** El nombre de un cliente, que puede ser persona o negocio. */
export const customerName = (customer: {
  firstname?: string | null;
  lastname?: string | null;
  businessName?: string | null;
}): string =>
  customer.businessName?.trim() ||
  [customer.firstname, customer.lastname].filter(Boolean).join(" ").trim() ||
  "Sin nombre";

/** `14:05` de una fecha ISO, en la hora del navegador. */
export const formatTime = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
