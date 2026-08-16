"use client";

import React from "react";
import { ChevronDown, LogOut, Menu, User } from "lucide-react";

import { logout } from "@/lib/logout";

interface Props {
  onOpenMenu: () => void;
}

const Header = ({ onOpenMenu }: Props) => {
  const [isOpen, setIsOpen] = React.useState<boolean>(false);
  const [isSigningOut, setIsSigningOut] = React.useState<boolean>(false);
  const menuRef = React.useRef<HTMLDivElement | null>(null);

  // Cerrar al hacer clic fuera o con Escape.
  React.useEffect((): (() => void) | undefined => {
    if (!isOpen) return undefined;

    const handleClickOutside = (event: MouseEvent): void => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return (): void => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const handleSignOut = React.useCallback(async (): Promise<void> => {
    setIsSigningOut(true);
    await logout();
  }, []);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-borde bg-superficie px-4 lg:px-8">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Abrir menú"
        className="-ml-1 rounded-campo p-2 text-tenue transition-colors hover:bg-superficie-2 hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta lg:hidden"
      >
        <Menu size={20} strokeWidth={2} aria-hidden="true" />
      </button>

      <div className="relative ml-auto" ref={menuRef}>
        <button
          type="button"
          onClick={() => setIsOpen((value: boolean): boolean => !value)}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          className="flex items-center gap-2 rounded-campo px-2.5 py-1.5 text-sm font-medium text-texto transition-colors hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-violeta-suave text-violeta-texto">
            <User size={15} strokeWidth={2} aria-hidden="true" />
          </span>
          <span className="hidden sm:inline">Superadministrador</span>
          <ChevronDown size={15} strokeWidth={2} aria-hidden="true" />
        </button>

        {isOpen ? (
          <div
            role="menu"
            className="absolute right-0 mt-1.5 w-52 overflow-hidden rounded-tarjeta border border-borde bg-superficie py-1 shadow-lg"
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleSignOut}
              disabled={isSigningOut}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-sm font-medium text-texto transition-colors hover:bg-superficie-2 disabled:opacity-60"
            >
              <LogOut size={16} strokeWidth={2} aria-hidden="true" />
              {isSigningOut ? "Cerrando sesión…" : "Cerrar sesión"}
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
};

export default Header;
