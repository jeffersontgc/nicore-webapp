/**
 * El RUC de Nicaragua: 14 caracteres sin guiones.
 *
 * Espejo de `src/utils/ruc.ts` del backend; si uno cambia, cambia el otro. Vive
 * en `@nicore/data` porque es lo que ya importan las dos apps.
 */

export const RUC_FORMAT_MESSAGE =
  "El RUC lleva 14 caracteres sin guiones: una letra y 13 números si es empresa, o los 13 números y la letra de la cédula si es persona.";

const RUC_SEPARATORS = /[\s-]/g;
const RUC_PATTERN = /^([A-Z][0-9]{13}|[0-9]{13}[A-Z])$/;
const RUC_LEGAL_ENTITY_PATTERN = /^[A-Z][0-9]{13}$/;
const RUC_NATURAL_PERSON_PATTERN = /^[0-9]{13}[A-Z]$/;

export type RucPersonType = "NATURAL" | "JURIDICA";

/** Mayúsculas y sin guiones ni espacios: así se guarda. */
export const normalizeRuc = (raw: string): string =>
  raw.replace(RUC_SEPARATORS, "").toUpperCase();

/** Valida el valor ya normalizado. */
export const isValidRuc = (value: string): boolean => RUC_PATTERN.test(value);

/** Letra al inicio: empresa. Letra al final: persona. Si no, no se sabe. */
export const inferPersonTypeFromRuc = (value: string): RucPersonType | null => {
  const normalized = normalizeRuc(value);
  if (RUC_LEGAL_ENTITY_PATTERN.test(normalized)) return "JURIDICA";
  if (RUC_NATURAL_PERSON_PATTERN.test(normalized)) return "NATURAL";
  return null;
};

/**
 * El error de un RUC tecleado, o `null` si está bien.
 *
 * Solo valida si el valor **cambió** respecto del inicial: un RUC viejo y
 * mal escrito no debe impedir corregir el teléfono. Vacío es válido (borra o no
 * se captura). El backend es la autoridad.
 */
export const getRucError = (
  value: string,
  initialValue: string | null = null,
): string | null => {
  const normalized = normalizeRuc(value);
  if (normalized === "") return null;
  if (normalized === normalizeRuc(initialValue ?? "")) return null;
  return isValidRuc(normalized) ? null : RUC_FORMAT_MESSAGE;
};

/**
 * Qué RUC mandar al guardar: normalizado si cambió; si no, el original tal
 * cual, para no reescribir un valor viejo que nadie tocó.
 */
export const resolveRucForSubmit = (
  value: string,
  initialValue: string | null = null,
): string =>
  normalizeRuc(value) !== normalizeRuc(initialValue ?? "")
    ? normalizeRuc(value)
    : value.trim();
