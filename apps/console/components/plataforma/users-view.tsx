"use client";

import React from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { Plus } from "lucide-react";

import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyNote from "@/components/ui/empty-note";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Pagination from "@/components/ui/pagination";
import StatusChip from "@/components/ui/status-chip";
import PlatformUserDialog from "@/components/plataforma/platform-user-dialog";
import useDebounce from "@/hooks/useDebounce";
import { formatDate } from "@/lib/store-labels";
import { PLATFORM_USERS, SET_PLATFORM_USER_ACTIVE } from "@/utils/querys";
import type { PlatformUserRow, PlatformUsersData } from "@/types/platform";

const TAKE = 20;

/**
 * Personal de Nicore con acceso al console.
 *
 * Existe para no depender del seeder (`yarn seed:system`) cuando haya alguien
 * más que el superadministrador inicial.
 */
const UsersView = () => {
  const [search, setSearch] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(1);
  const [creating, setCreating] = React.useState<boolean>(false);

  const debouncedSearch: string = useDebounce(search, 300);

  const { data, loading, error, refetch } = useQuery<PlatformUsersData>(
    PLATFORM_USERS,
    {
      variables: { page, take: TAKE, search: debouncedSearch || undefined },
      fetchPolicy: "cache-and-network",
    },
  );

  const [setActive, { loading: saving, error: activeError }] = useMutation(
    SET_PLATFORM_USER_ACTIVE,
    { onCompleted: () => void refetch() },
  );

  const result = data?.platformUsers;
  const rows = result?.data ?? [];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-tenue">
          {result ? (
            <>
              <span className="cifra font-semibold text-texto">
                {result.total}
              </span>{" "}
              {result.total === 1 ? "cuenta" : "cuentas"} de plataforma
            </>
          ) : (
            "Cargando…"
          )}
        </p>

        <Button type="button" onClick={() => setCreating(true)}>
          <Plus size={16} aria-hidden="true" />
          Nuevo usuario
        </Button>
      </div>

      {activeError ? <ErrorNote message={activeError.message} /> : null}

      <Card>
        <div className="border-b border-borde px-5 py-4">
          <div className="max-w-md space-y-1.5">
            <label
              htmlFor="buscar-usuario"
              className="block text-xs font-semibold text-texto"
            >
              Buscar
            </label>
            <input
              id="buscar-usuario"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Nombre o correo"
              className="h-10 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto placeholder:text-tenue/70 focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>
        </div>

        {error && !data ? (
          <div className="px-5">
            <ErrorNote
              message={`No se pudieron cargar los usuarios. ${error.message}`}
              onRetry={() => void refetch()}
            />
          </div>
        ) : loading && !data ? (
          <Loader label="Cargando el personal…" />
        ) : rows.length === 0 ? (
          <EmptyNote>Ninguna cuenta coincide con esa búsqueda.</EmptyNote>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-borde text-left">
                    {["Persona", "Teléfono", "Alta", "Último acceso", "Estado", ""].map(
                      (h, i) => (
                        <th
                          key={h || `acc-${i}`}
                          className="px-5 py-3 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase"
                        >
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-borde">
                  {rows.map((u: PlatformUserRow) => {
                    const activo = u.status === "ACTIVE";

                    return (
                      <tr
                        key={u.uuid}
                        className="transition-colors hover:bg-superficie-2"
                      >
                        <td className="px-5 py-3">
                          <span className="block font-medium text-texto">
                            {u.firstname} {u.lastname}
                          </span>
                          <span className="text-xs text-tenue">{u.email}</span>
                        </td>
                        <td className="px-5 py-3 text-tenue">
                          {u.phone ?? "—"}
                        </td>
                        <td className="cifra px-5 py-3 text-xs text-tenue">
                          {formatDate(u.createdAt)}
                        </td>
                        <td className="cifra px-5 py-3 text-xs text-tenue">
                          {u.lastLoginAt ? formatDate(u.lastLoginAt) : "Nunca"}
                        </td>
                        <td className="px-5 py-3">
                          <StatusChip
                            tone={activo ? "exito" : "neutro"}
                            label={activo ? "Activa" : "Sin acceso"}
                          />
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              void setActive({
                                variables: {
                                  input: { uuid: u.uuid, isActive: !activo },
                                },
                              })
                            }
                            className="rounded-campo px-2.5 py-1 text-xs font-semibold text-tenue transition-colors hover:bg-superficie-2 hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                          >
                            {activo ? "Quitar acceso" : "Dar acceso"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <Pagination
              page={page}
              lastPage={result?.lastPage ?? 1}
              total={result?.total ?? 0}
              take={TAKE}
              onChange={setPage}
            />
          </>
        )}
      </Card>

      {creating ? (
        <PlatformUserDialog
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            void refetch();
          }}
        />
      ) : null}
    </>
  );
};

export default UsersView;
