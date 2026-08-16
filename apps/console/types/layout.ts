import type { LucideIcon } from "lucide-react";

/**
 * Tipos propios de la interfaz del console.
 *
 * Van aquí y no en `graphql/generated/` porque no vienen del backend: son
 * formas que solo existen en el frontend. Lo que sí venga del esquema —`Store`,
 * `Plan`, `PlatformCharge`— se importa de los tipos generados, no se reescribe.
 */

/** Tono del contador de un ítem, según lo que signifique el número. */
export type NavBadgeTone = "neutro" | "aviso" | "error";

/** Ítem de la barra lateral. */
export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /**
   * Número que acompaña al ítem. Se omite mientras no haya dato: un contador
   * inventado en un panel de cobranza es peor que ninguno.
   */
  badge?: number;
  badgeTone?: NavBadgeTone;
}

/**
 * Grupo de ítems. El título agrupa por **tarea**, no por entidad: el
 * superadministrador no piensa en "tablas", piensa en a quién le vendió y a
 * quién tiene que cobrarle.
 */
export interface NavGroup {
  /** Sin título, el grupo se pinta suelto arriba de todo. */
  title?: string;
  items: NavItem[];
}

/** Identidad que muestra la cabecera mientras no haya consulta `me`. */
export interface SessionUser {
  uuid: string;
  nombre: string;
  email: string;
}
