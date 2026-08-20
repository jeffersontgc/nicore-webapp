"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  createCategory,
  createProduct,
  createUnit,
  fetchBrands,
  fetchCatalogCategories,
  fetchTaxes,
  fetchUnits,
  type CatalogBrand,
  type CatalogCategory,
  type CatalogTax,
  type CatalogUnit,
  type VariantInput,
} from "@nicore/data";
import { Plus, TriangleAlert } from "lucide-react";

import QuickCreateDialog, {
  type QuickKind,
} from "@/components/catalogo/quick-create-dialog";
import VariantFields, {
  emptyVariant,
  suggestSku,
  toNumber,
  type VariantDraft,
} from "@/components/catalogo/variant-fields";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Section from "@/components/ui/section";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo guardar el producto.";

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * El alta de un producto.
 *
 * **Arranca como producto simple.** El modelo tiene variantes, pero la mayoría
 * de lo que vende una pulpería no las tiene: el producto *es* su variante. La
 * pantalla lo trata así por defecto y solo enseña la máquina de variantes a
 * quien la pide. Empezar mostrándola obliga a todos a aprender un concepto que
 * casi nadie necesita.
 *
 * **La existencia inicial va en el mismo formulario.** Un producto sin
 * existencia no se puede vender —la tienda no admite saldo negativo— así que
 * separarlo en otra pantalla garantiza que la mitad del catálogo nazca
 * inservible. Se puede dejar en cero y cargarla después.
 *
 * **Las categorías y unidades se crean desde aquí.** La primera vez no hay
 * ninguna, y mandar a configuración a mitad del formulario pierde lo escrito.
 */
const ProductForm = () => {
  const router = useRouter();
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branches = context?.branches ?? [];

  const [name, setName] = React.useState<string>("");
  const [description, setDescription] = React.useState<string>("");
  const [categoryUuid, setCategoryUuid] = React.useState<string>("");
  const [brandUuid, setBrandUuid] = React.useState<string>("");
  const [branchUuid, setBranchUuid] = React.useState<string>("");
  const [hasVariants, setHasVariants] = React.useState<boolean>(false);
  const [variants, setVariants] = React.useState<VariantDraft[]>([
    emptyVariant("v1"),
  ]);

  const [categories, setCategories] = React.useState<CatalogCategory[]>([]);
  const [brands, setBrands] = React.useState<CatalogBrand[]>([]);
  const [units, setUnits] = React.useState<CatalogUnit[]>([]);
  const [taxes, setTaxes] = React.useState<CatalogTax[]>([]);

  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [quick, setQuick] = React.useState<QuickKind | null>(null);
  const [quickError, setQuickError] = React.useState<string | null>(null);

  const [reloadToken, setReloadToken] = React.useState<number>(0);

  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let active = true;

    void (async () => {
      const [loadedCategories, loadedBrands, loadedUnits, loadedTaxes] =
        await Promise.all([
          fetchCatalogCategories(store.uuid).catch(() => []),
          fetchBrands(store.uuid).catch(() => []),
          fetchUnits(store.uuid).catch(() => []),
          fetchTaxes(store.uuid).catch(() => []),
        ]);
      if (!active) return;
      setCategories(loadedCategories.filter((c) => c.isActive));
      setBrands(loadedBrands);
      setUnits(loadedUnits);
      setTaxes(loadedTaxes);
    })();

    return (): void => {
      active = false;
    };
  }, [store, reloadToken]);

  /**
   * La primera sucursal viene puesta.
   *
   * Se **deriva** en vez de sincronizarse con un efecto: el valor no es un
   * estado nuevo, es "lo que eligió el usuario, o la primera". Copiarlo a
   * estado desde un efecto encadena un render y deja dos fuentes para el mismo
   * dato. Con una sola sucursal —el caso de casi todas las tiendas— la pregunta
   * ni siquiera se hace.
   */
  const selectedBranch = branchUuid || branches[0]?.uuid || "";

  const visibleVariants = hasVariants ? variants : variants.slice(0, 1);
  const canSave =
    name.trim().length >= 2 &&
    visibleVariants.every((variant) => toNumber(variant.price) > 0);

  const save = async (): Promise<void> => {
    if (!store) return;
    setIsBusy(true);
    setSaveError(null);
    try {
      const payload: VariantInput[] = visibleVariants.map((variant) => {
        // Se manda el SKU que la pantalla enseña, tocado o sugerido: si se
        // omitiera, el servidor generaría uno con sufijo y se guardaría algo
        // distinto de lo que el usuario acaba de leer.
        const sku = (
          variant.skuTouched
            ? variant.sku
            : suggestSku(name, hasVariants ? variant.name : "")
        ).trim();
        const stock = toNumber(variant.openingStock);
        return {
          ...(sku && { sku }),
          ...(hasVariants && variant.name.trim() && { name: variant.name.trim() }),
          basePrice: toNumber(variant.price),
          ...(toNumber(variant.cost) > 0 && { costPrice: toNumber(variant.cost) }),
          ...(variant.unitUuid && { unitUuid: variant.unitUuid }),
          ...(variant.taxUuids.length > 0 && { taxUuids: variant.taxUuids }),
          ...(variant.barcode.trim() && {
            barcodes: [{ barcode: variant.barcode.trim() }],
          }),
          ...(stock > 0 && { openingStock: stock }),
        };
      });

      const needsBranch = payload.some((v) => (v.openingStock ?? 0) > 0);
      const created = await createProduct({
        storeUuid: store.uuid,
        ...(needsBranch && selectedBranch ? { branchUuid: selectedBranch } : {}),
        name: name.trim(),
        ...(description.trim() && { description: description.trim() }),
        ...(categoryUuid && { categoryUuid }),
        ...(brandUuid && { brandUuid }),
        variants: payload,
      });

      router.push(`/catalogo/${created.uuid ?? ""}`);
    } catch (error: unknown) {
      setSaveError(errorText(error));
      setIsBusy(false);
    }
  };

  const quickCreate = async (values: {
    name: string;
    code: string;
    decimalAllowed: boolean;
  }): Promise<void> => {
    if (!store || !quick) return;
    setIsBusy(true);
    setQuickError(null);
    try {
      if (quick === "category") {
        const created = await createCategory({
          storeUuid: store.uuid,
          name: values.name,
          code: values.code,
        });
        setCategoryUuid(created.uuid ?? "");
      } else {
        const created = await createUnit({
          storeUuid: store.uuid,
          name: values.name,
          code: values.code,
          decimalAllowed: values.decimalAllowed,
        });
        // La unidad recién creada se pone en la variante que se está
        // escribiendo: se creó justo para ella.
        const unitUuid = created.uuid ?? "";
        setVariants((current) =>
          current.map((variant, index) =>
            index === 0 && !variant.unitUuid ? { ...variant, unitUuid } : variant,
          ),
        );
      }
      setQuick(null);
      setReloadToken((token) => token + 1);
    } catch (error: unknown) {
      setQuickError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  if (isShellLoading) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-40 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-64 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  return (
    <div className="space-y-5">
      <Section
        title="El producto"
        description="El nombre es lo que va a buscar el cajero, así que conviene que sea el que se usa en el mostrador."
      >
        <div className="grid gap-4">
          <div>
            <label htmlFor="product-name" className={LABEL}>
              Nombre
            </label>
            <input
              id="product-name"
              type="text"
              autoComplete="off"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Por ejemplo: Cemento Canal 42.5 kg"
              className={FIELD}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="product-category" className={LABEL}>
                Categoría
              </label>
              <div className="flex gap-2">
                <select
                  id="product-category"
                  value={categoryUuid}
                  onChange={(e) => setCategoryUuid(e.target.value)}
                  className={FIELD}
                >
                  <option value="">Sin categoría</option>
                  {categories.map((category) => (
                    <option key={category.uuid} value={category.uuid}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setQuickError(null);
                    setQuick("category");
                  }}
                  aria-label="Crear una categoría"
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-campo border border-borde bg-superficie-2 text-tenue transition-colors hover:border-violeta hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
              </div>
              {categories.length === 0 ? (
                <p className="mt-1.5 text-xs text-tenue">
                  Todavía no hay ninguna. Sirven para filtrar la rejilla del
                  punto de venta.
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="product-brand" className={LABEL}>
                Marca (opcional)
              </label>
              <select
                id="product-brand"
                value={brandUuid}
                onChange={(e) => setBrandUuid(e.target.value)}
                className={FIELD}
              >
                <option value="">Sin marca</option>
                {brands.map((brand) => (
                  <option key={brand.uuid} value={brand.uuid}>
                    {brand.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="product-description" className={LABEL}>
              Descripción (opcional)
            </label>
            <textarea
              id="product-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              placeholder="Notas internas sobre el producto…"
              className="min-h-[84px] w-full resize-y rounded-campo border border-borde bg-superficie-2 px-3.5 py-3 text-[15px] text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          {branches.length > 1 ? (
            <div>
              <label htmlFor="product-branch" className={LABEL}>
                Sucursal de la existencia inicial
              </label>
              <select
                id="product-branch"
                value={selectedBranch}
                onChange={(e) => setBranchUuid(e.target.value)}
                className={FIELD}
              >
                {branches.map((b) => (
                  <option key={b.uuid} value={b.uuid}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
      </Section>

      <Section
        title={hasVariants ? "Variantes" : "Precio y existencia"}
        description={
          hasVariants
            ? "Cada presentación con su precio y su código."
            : "Lo que hace falta para poder venderlo."
        }
        aside={
          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-texto">
            <input
              type="checkbox"
              checked={hasVariants}
              onChange={(e) => setHasVariants(e.target.checked)}
              className="h-4 w-4 accent-[var(--violeta)]"
            />
            Tiene variantes
          </label>
        }
      >
        <div className="grid gap-3">
          {!hasVariants ? (
            <p className="rounded-campo bg-superficie-2 px-3.5 py-2.5 text-[13px] text-tenue">
              Marcá “tiene variantes” solo si el mismo producto se vende en
              presentaciones con precio distinto — 600 ml y 1,5 L, o por talla.
            </p>
          ) : null}

          {visibleVariants.map((variant, index) => (
            <VariantFields
              key={variant.key}
              draft={variant}
              productName={name}
              index={index}
              showName={hasVariants}
              units={units}
              taxes={taxes}
              showStock={branches.length > 0}
              onChange={(next) =>
                setVariants((current) =>
                  current.map((item) =>
                    item.key === next.key ? next : item,
                  ),
                )
              }
              onRemove={
                hasVariants && visibleVariants.length > 1
                  ? () =>
                      setVariants((current) =>
                        current.filter((item) => item.key !== variant.key),
                      )
                  : null
              }
            />
          ))}

          {hasVariants ? (
            <Button
              variant="secondary"
              size="md"
              onClick={() =>
                setVariants((current) => [
                  ...current,
                  emptyVariant(`v${current.length + 1}-${Date.now()}`),
                ])
              }
            >
              <Plus size={16} aria-hidden="true" />
              Agregar variante
            </Button>
          ) : null}

          {units.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                setQuickError(null);
                setQuick("unit");
              }}
              className="rounded-campo border border-dashed border-borde px-3.5 py-3 text-left text-[13px] text-tenue transition-colors hover:border-violeta hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
            >
              <b className="font-semibold text-texto">
                Todavía no hay unidades de medida.
              </b>{" "}
              Creá una para que el ticket diga “2 lb” y no solo “2”.
            </button>
          ) : null}
        </div>
      </Section>

      {saveError ? (
        <p
          role="alert"
          className="flex items-start gap-2.5 rounded-tarjeta border border-error/30 bg-error/10 px-4 py-3 text-sm font-medium text-error"
        >
          <TriangleAlert size={17} aria-hidden="true" className="mt-px shrink-0" />
          {saveError}
        </p>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" href="/catalogo">
          Cancelar
        </Button>
        <Button
          onClick={() => void save()}
          disabled={!canSave}
          loading={isBusy}
          loadingText="Guardando…"
        >
          Guardar el producto
        </Button>
      </div>

      {quick ? (
        <QuickCreateDialog
          kind={quick}
          onClose={() => setQuick(null)}
          onCreate={(values) => void quickCreate(values)}
          isBusy={isBusy}
          error={quickError}
        />
      ) : null}
    </div>
  );
};

export default ProductForm;
