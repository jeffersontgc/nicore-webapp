"use client";

import React from "react";
import Link from "next/link";
import { endSession } from "@nicore/data";
import { LogOut, UserRound } from "lucide-react";

import { useShell } from "@/components/layout/shell-provider";
import TruncatedText from "@/components/ui/truncated-text";

/** Iniciales para el avatar. Con una sola palabra, la primera letra basta. */
const initials = (firstname?: string | null, lastname?: string | null): string =>
  [firstname, lastname]
    .filter(Boolean)
    .map((part) => (part as string).trim()[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 2) || "?";

/**
 * Menú de la sesión.
 *
 * Cerrar sesión va **separado por una línea y en rojo**: es la única acción
 * irreversible del menú, y pegarla al perfil hace que se pulse sin querer.
 */
const UserMenu = () => {
  const { context } = useShell();
  const [isOpen, setIsOpen] = React.useState<boolean>(false);
  const rootRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect((): (() => void) => {
    const onPointerDown = (event: MouseEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const user = context?.user;
  const name = user
    ? [user.firstname, user.lastname].filter(Boolean).join(" ") || user.email
    : "";

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="Tu cuenta"
        className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-violeta text-xs font-bold text-sobre-violeta transition-colors hover:bg-violeta-hondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta max-sm:h-11 max-sm:w-11 pointer-coarse:h-11 pointer-coarse:w-11"
      >
        {user ? initials(user.firstname, user.lastname) : ""}
      </button>

      {isOpen ? (
        <div
          role="menu"
          className="absolute top-full right-0 z-40 mt-2 w-60 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-r3 border border-borde bg-superficie shadow-lg motion-safe:animate-[auth-in_150ms_ease-out]"
        >
          <div className="border-b border-borde px-4 py-3">
            <TruncatedText className="text-sm font-semibold text-texto">{name}</TruncatedText>
            <TruncatedText className="text-xs text-tenue">{user?.email ?? ""}</TruncatedText>
            {context?.isOwner ? (
              <p className="mt-1.5 inline-block rounded-full bg-violeta-suave px-2 py-0.5 text-[11px] leading-4 font-bold whitespace-nowrap text-violeta-texto">
                Dueño
              </p>
            ) : null}
          </div>

          <div className="p-1.5">
            <Link
              href="/settings"
              role="menuitem"
              onClick={() => setIsOpen(false)}
              className="flex h-11 items-center gap-2.5 rounded-campo px-2.5 text-[13px] font-medium text-texto-2 transition-colors hover:bg-superficie-2 hover:text-texto"
            >
              <UserRound size={16} aria-hidden="true" className="text-tenue" />
              Mi perfil
            </Link>
          </div>

          <div className="border-t border-borde p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => endSession("/auth/login")}
              className="flex h-11 w-full items-center gap-2.5 rounded-campo px-2.5 text-[13px] font-medium text-error-texto transition-colors hover:bg-error-suave"
            >
              <LogOut size={16} aria-hidden="true" />
              Cerrar sesión
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default UserMenu;
