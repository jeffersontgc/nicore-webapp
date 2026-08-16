"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";

import Logo from "@/components/layout/logo";
import { NAV } from "@/components/layout/nav";
import type { NavBadgeTone, NavGroup, NavItem } from "@/types/layout";

/** Contadores por ruta. Se omite lo que no tenga dato todavía. */
export type NavCounts = Partial<Record<string, number>>;

interface Props {
  /** Abierta como cajón en pantallas chicas. */
  isOpen: boolean;
  onClose: () => void;
  counts?: NavCounts;
}

const BADGE_TONE: Record<NavBadgeTone, string> = {
  neutro: "bg-white/10 text-white/60",
  aviso: "bg-aviso/20 text-aviso",
  error: "bg-error/20 text-error",
};

const Sidebar = ({ isOpen, onClose, counts = {} }: Props) => {
  const pathname: string = usePathname();

  // Cerrar el cajón al navegar: en móvil el link no lo cierra solo y la
  // pantalla nueva queda tapada.
  React.useEffect((): void => {
    onClose();
    // Solo al cambiar de ruta; `onClose` es estable en el shell.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  React.useEffect((): (() => void) | undefined => {
    if (!isOpen) return undefined;

    const handleEscape = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleEscape);
    return (): void => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  return (
    <>
      {/* Velo del cajón en móvil */}
      {isOpen ? (
        <button
          type="button"
          aria-label="Cerrar menú"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-indigo/60 lg:hidden"
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-indigo text-white transition-transform duration-200 lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 px-5">
          <Logo />
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú"
            className="-mr-1.5 rounded-campo p-1.5 text-white/50 transition-colors hover:bg-white/5 hover:text-white lg:hidden"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
          {NAV.map((group: NavGroup, index: number) => (
            <div key={group.title ?? `group-${index}`} className="space-y-0.5">
              {group.title ? (
                <p className="px-3 pb-1.5 text-[10px] font-bold tracking-[0.12em] text-white/35 uppercase">
                  {group.title}
                </p>
              ) : null}

              {group.items.map(
                ({ href, label, icon: Icon, badgeTone }: NavItem) => {
                  const isActive: boolean =
                    pathname === href || pathname.startsWith(`${href}/`);
                  const count: number | undefined = counts[href];

                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={isActive ? "page" : undefined}
                      className={`group relative flex items-center gap-3 rounded-campo py-2 pr-2.5 pl-3 text-sm transition-colors ${
                        isActive
                          ? "bg-white/10 font-semibold text-white"
                          : "font-medium text-white/55 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      {/* Marca de posición: se lee más rápido que el relleno solo */}
                      <span
                        aria-hidden="true"
                        className={`absolute top-1.5 bottom-1.5 -left-3 w-0.5 rounded-r-full bg-violeta transition-opacity ${
                          isActive ? "opacity-100" : "opacity-0"
                        }`}
                      />
                      <Icon
                        size={18}
                        strokeWidth={2}
                        aria-hidden="true"
                        className={isActive ? "text-violeta-texto" : ""}
                      />
                      <span className="flex-1 truncate">{label}</span>

                      {count !== undefined && count > 0 ? (
                        <span
                          className={`cifra rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                            BADGE_TONE[badgeTone ?? "neutro"]
                          }`}
                        >
                          {count}
                        </span>
                      ) : null}
                    </Link>
                  );
                },
              )}
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/10 px-5 py-3.5 text-[11px] text-white/35">
          Personal de plataforma
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
