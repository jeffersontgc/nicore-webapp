"use client";

import React from "react";
import type { ExpenseCategoryItem } from "@nicore/data";
import { Plus } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import StatusChip from "@/components/ui/status-chip";
import { formatDate } from "@/lib/expense-labels";
import TruncatedText from "@/components/ui/truncated-text";

export interface CategoryValues {
  uuid?: string;
  name: string;
  code: string;
  description: string;
  isActive: boolean;
}

interface Props {
  categories: ExpenseCategoryItem[];
  onClose: () => void;
  onSave: (values: CategoryValues) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Las categorías de gasto.
 *
 * La lista y el formulario van en el mismo diálogo porque son la misma tarea:
 * casi nadie abre esto para crear una categoría a ciegas, se abre para ver las
 * que hay y añadir la que falta. Separarlos obligaría a cerrar y volver a abrir
 * para comprobar si ya existía.
 *
 * **Cada una enseña lo que se lleva.** Es lo que convierte una lista de nombres
 * en una decisión: una categoría con cero gastos en un año no hace falta, y dos
 * que se llevan la mitad cada una probablemente haya que partirlas.
 *
 * **Se apagan, no se borran.** Los gastos viejos siguen apuntando a ellas y el
 * reporte del año pasado tiene que seguir sabiendo cómo se llamaban.
 */
const CategoryDialog = ({
  categories,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const [editing, setEditing] = React.useState<ExpenseCategoryItem | null>(
    null,
  );
  const [isCreating, setIsCreating] = React.useState<boolean>(false);
  const [name, setName] = React.useState<string>("");
  const [code, setCode] = React.useState<string>("");
  const [description, setDescription] = React.useState<string>("");
  const [isActive, setIsActive] = React.useState<boolean>(true);

  const openForm = (category: ExpenseCategoryItem | null): void => {
    setEditing(category);
    setIsCreating(category === null);
    setName(category?.name ?? "");
    setCode(category?.code ?? "");
    setDescription(category?.description ?? "");
    setIsActive(category?.isActive ?? true);
  };

  const closeForm = (): void => {
    setEditing(null);
    setIsCreating(false);
  };

  const isFormOpen = isCreating || editing !== null;

  return (
    <Modal
      title="Categorías de gasto"
      subtitle="El eje del reporte: es lo que contesta en qué se va la plata."
      size="lg"
      onClose={onClose}
      footer={
        isFormOpen ? (
          <>
            <Button variant="secondary" onClick={closeForm} disabled={isBusy}>
              Volver a la lista
            </Button>
            <Button
              onClick={() =>
                onSave({
                  ...(editing && { uuid: editing.uuid }),
                  name: name.trim(),
                  code: code.trim(),
                  description: description.trim(),
                  isActive,
                })
              }
              disabled={name.trim().length === 0}
              loading={isBusy}
              loadingText="Guardando…"
            >
              {editing ? "Guardar" : "Crear la categoría"}
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose} disabled={isBusy}>
              Cerrar
            </Button>
            <Button onClick={() => openForm(null)}>
              <Plus size={16} aria-hidden="true" />
              Nueva categoría
            </Button>
          </>
        )
      }
    >
      <div className="space-y-4">
        {error ? (
          <p
            role="alert"
            className="rounded-campo border border-error/30 bg-error-suave px-3.5 py-2.5 text-sm font-medium text-error-texto"
          >
            {error}
          </p>
        ) : null}

        {isFormOpen ? (
          <>
            <div>
              <label htmlFor="cat-name" className={LABEL}>
                Cómo se llama
              </label>
              <input
                id="cat-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="off"
                autoFocus
                placeholder="Servicios básicos"
                className={FIELD}
              />
            </div>

            <div>
              <label htmlFor="cat-code" className={LABEL}>
                Código
              </label>
              <input
                id="cat-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="off"
                placeholder="Se genera del nombre"
                className={`cifra ${FIELD}`}
              />
            </div>

            <div>
              <label htmlFor="cat-description" className={LABEL}>
                Qué entra acá
              </label>
              <textarea
                id="cat-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="Luz, agua y teléfono"
                className="w-full py-2.5 rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:text-base pointer-coarse:text-base resize-y"
              />
              <p className="mt-1.5 text-xs text-tenue">
                Es lo que evita que la misma cosa se apunte en dos rubros
                distintos según quién la apunte.
              </p>
            </div>

            {editing ? (
              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-texto">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="mt-0.5 size-5 accent-violeta"
                />
                <span>
                  Se ofrece al apuntar un gasto
                  <span className="block text-xs text-tenue">
                    Apagarla no la borra: los gastos viejos siguen contando en
                    ella y el reporte del año pasado sigue cuadrando.
                  </span>
                </span>
              </label>
            ) : null}
          </>
        ) : categories.length === 0 ? (
          <p className="rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5 text-[13px] text-tenue">
            Todavía no hay categorías. Creá al menos una: sin ellas, el gasto se
            apunta pero el reporte del mes no puede decir en qué se va la plata.
          </p>
        ) : (
          <ul className="divide-y divide-borde overflow-hidden rounded-campo border border-borde">
            {categories.map((category) => (
              <li
                key={category.uuid}
                className="flex items-start justify-between gap-3 bg-superficie px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-texto">
                    {category.name}
                    {!category.isActive ? (
                      <StatusChip tone="neutro" label="Apagada" />
                    ) : null}
                  </p>
                  <TruncatedText className="text-xs text-tenue">
                    {category.code ? (
                      <span className="cifra">{category.code}</span>
                    ) : null}
                    {category.description ? ` · ${category.description}` : ""}
                  </TruncatedText>
                  <p className="text-xs text-tenue">
                    {category.expenseCount === 0
                      ? "sin usar todavía"
                      : `${category.expenseCount} ${category.expenseCount === 1 ? "gasto" : "gastos"}`}
                    {category.lastUsedAt
                      ? ` · último ${formatDate(category.lastUsedAt)}`
                      : ""}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <b className="cifra font-semibold text-texto">
                    <Money amount={category.lastYear} compact />
                  </b>
                  <span className="text-[11px] text-tenue">en 12 meses</span>
                  <Button
                    size="md"
                    variant="ghost"
                    onClick={() => openForm(category)}
                  >
                    Editar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
};

export default CategoryDialog;
