/**
 * Componentes compartidos entre `store` y `console`.
 *
 * Un componente sube aquí cuando lo usan las dos apps, no antes. Subir de más
 * obliga a mantener una API compartida para algo que solo tiene un consumidor.
 * El inventario previsto está en docs/components.md.
 */
export { DateRangeField } from "./date-range-field";
export { Switch } from "./switch";
