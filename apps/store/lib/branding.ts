/**
 * Las tipografías que la tienda puede elegir, y cómo se leen los colores.
 *
 * ─── Por qué estas fuentes y no otras ──────────────────────────────────────
 *
 * `docs/brand.md` fija cuatro criterios para la tipografía de un punto de
 * venta, y no son de gusto: **cifras tabulares** —para que una columna de
 * totales se alinee—, **cero contra o y uno contra ele** —un SKU mal leído es
 * un producto mal vendido—, **densidad legible a 13 px** y una hermana
 * monoespaciada para el ticket. Las seis de acá los cumplen. Una tipografía
 * decorativa no entra: la marca de la tienda no puede costar una venta.
 *
 * ─── Por qué no viven en `public/fonts` ────────────────────────────────────
 *
 * Se comprobó: `next/font/local` sí admite archivos en `public/fonts`. Pero
 * `next/font/google` **ya los descarga en tiempo de compilación y los sirve
 * desde el propio dominio** —cero peticiones a un CDN externo, cero salto de
 * maquetación—, y además hace el subconjunto latino y la precarga. Meter los
 * `.woff2` a mano en `public/fonts` daría lo mismo en privacidad y rendimiento,
 * a cambio de seis binarios en el repositorio que hay que actualizar a mano.
 *
 * Si algún día hace falta una fuente que no esté en Google Fonts —una comprada,
 * o la de un cliente—, ahí sí: `next/font/local` con el archivo en
 * `public/fonts`, y una entrada más en esta lista.
 */

/** El identificador que se guarda en la base. */
export type FontId =
  | "geist"
  | "inter"
  | "ibm-plex-sans"
  | "source-sans"
  | "nunito-sans"
  | "rubik";

export interface FontOption {
  id: FontId;
  /** Como se llama, para el selector. */
  name: string;
  /** Qué carácter tiene, en una línea. Es lo que decide la elección. */
  tagline: string;
  /**
   * La variable CSS que declara `app/layout.tsx` con `next/font`.
   *
   * El proveedor apunta `--font-sans` a esta, y con eso cambia toda la
   * aplicación sin tocar una sola clase.
   */
  variable: string;
}

export const FONTS: FontOption[] = [
  {
    id: "geist",
    name: "Geist",
    tagline: "La de Nicore. Hecha para interfaces de producto.",
    variable: "--font-geist-sans",
  },
  {
    id: "inter",
    name: "Inter",
    tagline: "La más neutra. Aguanta bien los tamaños chicos.",
    variable: "--font-inter",
  },
  {
    id: "ibm-plex-sans",
    name: "IBM Plex Sans",
    tagline: "Más técnica y con carácter. Buena para ferretería.",
    variable: "--font-plex",
  },
  {
    id: "source-sans",
    name: "Source Sans",
    tagline: "Clásica y sobria. Se lee cómoda en pantallas largas.",
    variable: "--font-source",
  },
  {
    id: "nunito-sans",
    name: "Nunito Sans",
    tagline: "Redondeada y amable. Para un negocio de trato cercano.",
    variable: "--font-nunito",
  },
  {
    id: "rubik",
    name: "Rubik",
    tagline: "Ancha y firme. Se lee de lejos, buena para mostrador.",
    variable: "--font-rubik",
  },
];

/** La fuente por su id, con caída a la de siempre ante un valor desconocido. */
export const fontById = (id: string | null | undefined): FontOption =>
  FONTS.find((f) => f.id === id) ?? FONTS[0];

/**
 * Los fondos que se pueden elegir.
 *
 * **Lista cerrada, al revés que los colores de marca.** Un fondo libre arrastra
 * todo lo demás: los textos, los bordes y las superficies de las tarjetas se
 * calculan contra él, y un fondo a media luz —un azul medio, un beige— deja la
 * aplicación sin contraste en ningún sitio. Acá cinco juegos ya probados; allá
 * el dueño elige lo que quiera porque solo pinta acentos.
 *
 * `muestra` es cómo se dibuja el cuadrito del selector: el fondo de la
 * pantalla y el de una tarjeta encima, que es lo que de verdad se va a ver.
 */
export interface BackgroundOption {
  id: string;
  name: string;
  tagline: string;
  muestra: { fondo: string; tarjeta: string; texto: string };
}

export const BACKGROUNDS: BackgroundOption[] = [
  {
    id: "white",
    name: "Blanco",
    tagline: "El de siempre. Va bien con luz de día.",
    muestra: { fondo: "#f7f8fc", tarjeta: "#ffffff", texto: "#1b1e33" },
  },
  {
    id: "gray",
    name: "Gris",
    tagline: "Claro pero sin blanco puro. Cansa menos bajo fluorescente.",
    muestra: { fondo: "#e8eaf0", tarjeta: "#f6f7fa", texto: "#1b1e33" },
  },
  {
    id: "dark",
    name: "Oscuro",
    tagline: "Para mostradores con poca luz.",
    muestra: { fondo: "#0e0f1c", tarjeta: "#17192e", texto: "#e8eaf6" },
  },
  {
    id: "black",
    name: "Negro",
    tagline: "Negro de verdad. Para pantallas OLED.",
    muestra: { fondo: "#000000", tarjeta: "#0c0c0f", texto: "#e8eaf6" },
  },
  {
    id: "system",
    name: "Según el dispositivo",
    tagline: "Claro de día y oscuro de noche, como lo tenga el aparato.",
    muestra: { fondo: "#0e0f1c", tarjeta: "#ffffff", texto: "#8a90ad" },
  },
];

export const backgroundById = (id: string | null | undefined): BackgroundOption =>
  BACKGROUNDS.find((b) => b.id === id) ?? BACKGROUNDS[0];

// ─── Color ──────────────────────────────────────────────────────────────────

/** `#rrggbb` → `[r, g, b]`. Devuelve `null` si no es un color válido. */
const toRgb = (hex: string): [number, number, number] | null => {
  const limpio = hex.trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(limpio)) return null;
  return [
    parseInt(limpio.slice(1, 3), 16),
    parseInt(limpio.slice(3, 5), 16),
    parseInt(limpio.slice(5, 7), 16),
  ];
};

/**
 * La luminancia relativa de un color, según WCAG.
 *
 * No es el promedio de los tres canales: el ojo ve el verde mucho más claro que
 * el azul, y un promedio simple diría que `#0000ff` y `#00ff00` se parecen. De
 * ahí los coeficientes y la corrección de gamma.
 */
const luminancia = (hex: string): number => {
  const rgb = toRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((canal) => {
    const v = canal / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** El contraste entre dos colores, de 1 a 21. WCAG pide 4.5 para texto. */
export const contrast = (a: string, b: string): number => {
  const la = luminancia(a);
  const lb = luminancia(b);
  const claro = Math.max(la, lb);
  const oscuro = Math.min(la, lb);
  return (claro + 0.05) / (oscuro + 0.05);
};

/** La tinta de la marca sobre fondo claro. El mismo `--texto` de la paleta. */
const TINTA = "#1b1e33";
const BLANCO = "#ffffff";

/**
 * Qué color de texto va encima de un fondo.
 *
 * **No se configura, se calcula.** Un dueño que elige un amarillo y le pone
 * texto blanco construye una tienda que no se puede leer, y después nadie sabe
 * por qué. Se elige el que más contraste da, que es lo que haría alguien que
 * sabe de esto.
 */
export const inkOn = (background: string): string =>
  contrast(background, BLANCO) >= contrast(background, TINTA) ? BLANCO : TINTA;

/** El matiz de un color en grados (0–360) y cuánto color tiene (0–1). */
const matizYFuerza = (hex: string): { hue: number; chroma: number } | null => {
  const rgb = toRgb(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb.map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return { hue: 0, chroma: 0 };
  let hue: number;
  if (max === r) hue = 60 * (((g - b) / delta) % 6);
  else if (max === g) hue = 60 * ((b - r) / delta + 2);
  else hue = 60 * ((r - g) / delta + 4);
  return { hue: (hue + 360) % 360, chroma: delta };
};

/**
 * Si un color se va a confundir con el rojo de los errores.
 *
 * Es la única colisión que se avisa, y no por gusto: **el rojo significa que
 * algo falló**, en esta aplicación y en todas. Una tienda con la marca en rojo
 * tiene la barra lateral, los acentos y los avisos de error del mismo color, y
 * entonces el aviso de que una venta no se guardó deja de saltar a la vista.
 *
 * El verde de «al día» y el ámbar de los avisos también pueden quedar cerca de
 * una marca verde o naranja, y ahí no se avisa: son estados que ya vienen con
 * su texto al lado —«Al día», «Vencido»—, así que perder el color molesta pero
 * no esconde nada. Un error que no se ve, sí.
 *
 * El umbral son 15 grados de matiz, que es lo que separa un carmesí del rojo de
 * error (15°) de un naranja quemado (17°). Medido, no elegido a ojo.
 */
export const looksLikeError = (hex: string): boolean => {
  const c = matizYFuerza(hex);
  if (!c || c.chroma < 0.25) return false;
  const distancia = Math.min(c.hue, 360 - c.hue);
  return distancia <= 15;
};

/**
 * Si un color sirve como fondo de algo con texto encima.
 *
 * Se avisa por debajo de 4.5:1 —el mínimo de WCAG para texto normal— aunque se
 * deje guardar: es la marca del negocio y la decisión es suya, pero tiene que
 * enterarse antes y no cuando un cliente no pueda leer el total.
 */
export const readableEnough = (background: string): boolean =>
  contrast(background, inkOn(background)) >= 4.5;
