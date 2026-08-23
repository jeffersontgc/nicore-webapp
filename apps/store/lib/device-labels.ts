import type {
  DeviceConnection,
  DeviceKind,
  DeviceReportStatus,
  DeviceSupportStatus,
} from "@nicore/data";

/**
 * Cómo se nombra cada cosa en pantalla.
 *
 * En el idioma del mostrador, no en el del catálogo técnico: quien pone una
 * impresora en su pulpería no busca «RECEIPT_PRINTER», busca «impresora de
 * tickets». El nombre técnico se guarda; lo que se lee es esto.
 */
export const DEVICE_KIND: Record<
  DeviceKind,
  { label: string; plural: string; hint: string }
> = {
  RECEIPT_PRINTER: {
    label: "Impresora de tickets",
    plural: "Impresoras de tickets",
    hint: "La que saca el comprobante al cobrar",
  },
  LABEL_PRINTER: {
    label: "Impresora de etiquetas",
    plural: "Impresoras de etiquetas",
    hint: "Para las etiquetas con código de barras de los productos",
  },
  BARCODE_SCANNER: {
    label: "Lector de códigos",
    plural: "Lectores de códigos",
    hint: "La pistola que lee el código del producto",
  },
  SCALE: {
    label: "Báscula",
    plural: "Básculas",
    hint: "Para lo que se vende por peso",
  },
  CASH_DRAWER: {
    label: "Gaveta de dinero",
    plural: "Gavetas de dinero",
    hint: "El cajón que se abre al cobrar",
  },
  CUSTOMER_DISPLAY: {
    label: "Visor del cliente",
    plural: "Visores del cliente",
    hint: "La pantallita que le muestra el total al cliente",
  },
  OTHER: { label: "Otro aparato", plural: "Otros aparatos", hint: "" },
};

export const DEVICE_CONNECTION: Record<
  DeviceConnection,
  { label: string; hint: string }
> = {
  BLUETOOTH_CLASSIC: {
    label: "Bluetooth",
    hint: "El Bluetooth de siempre. Es lo que usan casi todas las impresoras.",
  },
  BLUETOOTH_LE: {
    label: "Bluetooth de bajo consumo",
    hint: "Más lento para imprimir. Si el aparato hace los dos, conviene el otro.",
  },
  USB: { label: "Cable USB", hint: "Enchufado a la computadora." },
  SERIAL: {
    label: "Cable serie",
    hint: "El conector ancho de siempre, o por adaptador USB.",
  },
  NETWORK: { label: "Por red", hint: "Con su propia dirección IP." },
  OTHER: { label: "Otra", hint: "" },
};

/**
 * Qué tan bien lo soportamos.
 *
 * `REQUESTED` se dice como «pedido, en cola» y no como «no soportado»: es un
 * aparato que alguien reportó y todavía no se ha trabajado, y confundirlo con
 * un rechazo desanima a reportar.
 */
export const DEVICE_SUPPORT: Record<
  DeviceSupportStatus,
  { label: string; tone: "exito" | "aviso" | "error" | "neutro"; hint: string }
> = {
  SUPPORTED: {
    label: "Funciona",
    tone: "exito",
    hint: "Habla un protocolo estándar y no hace falta nada más.",
  },
  PARTIAL: {
    label: "Funciona con reservas",
    tone: "aviso",
    hint: "Sirve, pero con alguna limitación. Está dicha en las notas.",
  },
  REQUESTED: {
    label: "Pedido, en cola",
    tone: "neutro",
    hint: "Alguien lo reportó y todavía no se ha trabajado.",
  },
  UNSUPPORTED: {
    label: "No se soporta",
    tone: "error",
    hint: "Se miró y no se va a soportar. El motivo está en las notas.",
  },
};

export const DEVICE_REPORT_STATUS: Record<
  DeviceReportStatus,
  { label: string; tone: "exito" | "aviso" | "error" | "info" | "neutro" }
> = {
  OPEN: { label: "Esperando revisión", tone: "aviso" },
  IN_PROGRESS: { label: "Lo están viendo", tone: "info" },
  RESOLVED: { label: "Resuelto", tone: "exito" },
  DECLINED: { label: "No se va a soportar", tone: "neutro" },
};

/** Los tipos en el orden en que se enchufan en un mostrador de verdad. */
export const DEVICE_KIND_ORDER: DeviceKind[] = [
  "RECEIPT_PRINTER",
  "BARCODE_SCANNER",
  "CASH_DRAWER",
  "SCALE",
  "LABEL_PRINTER",
  "CUSTOMER_DISPLAY",
  "OTHER",
];
