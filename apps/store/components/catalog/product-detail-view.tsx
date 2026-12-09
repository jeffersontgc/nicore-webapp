"use client";

import React from "react";
import {
  addBarcode,
  fetchCatalogCategories,
  fetchProduct,
  fetchUnits,
  fetchVariantStock,
  removeBarcode,
  setPrimaryBarcode,
  updateProduct,
  updateVariant,
  type CatalogCategory,
  type CatalogUnit,
  type ProductDetail,
  type Variant,
  type VariantStock,
} from "@nicore/data";
import { Barcode, Pencil } from "lucide-react";

import BarcodeDialog from "@/components/catalog/barcode-dialog";
import VariantDialog from "@/components/catalog/variant-dialog";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import {
  formatDate,
  formatQuantity,
  margin,
  PRODUCT_STATUS,
  stockTone,
} from "@/lib/catalog-labels";
import TruncatedText from "@/components/ui/truncated-text";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

type Panel = null | "variant" | "barcodes";

/**
 * El detalle de un producto.
 *
 * Contesta en este orden: **qué es y si se vende**, **a cuánto y con qué
 * margen**, **cuánto queda y dónde**, y **con qué se escanea**. El margen va
 * junto al precio porque es la pregunta que sigue siempre al precio.
 *
 * La existencia se enseña **por sucursal** y no sumada: con dos sucursales, un
 * total de doce no dice si se puede vender en la que atiende al cliente.
 */
const ProductDetailView = ({ uuid }: { uuid: string }) => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const isOwner = context?.isOwner ?? false;

  const [product, setProduct] = React.useState<ProductDetail | null>(null);
  const [stock, setStock] = React.useState<VariantStock[]>([]);
  const [units, setUnits] = React.useState<CatalogUnit[]>([]);
  const [categories, setCategories] = React.useState<CatalogCategory[]>([]);

  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [panel, setPanel] = React.useState<Panel>(null);
  const [editing, setEditing] = React.useState<Variant | null>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);

  const [reloadToken, setReloadToken] = React.useState<number>(0);
  const reload = (): void => setReloadToken((token) => token + 1);

  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let active = true;

    void (async () => {
      try {
        const [detail, stockRows, unitRows, categoryRows] = await Promise.all([
          fetchProduct(uuid),
          fetchVariantStock(store.uuid, uuid).catch(() => []),
          fetchUnits(store.uuid).catch(() => []),
          fetchCatalogCategories(store.uuid).catch(() => []),
        ]);
        if (!active) return;
        setProduct(detail);
        setStock(stockRows);
        setUnits(unitRows);
        setCategories(categoryRows.filter((c) => c.isActive));
        setLoadError(null);
        // El diálogo abierto se refresca con los datos nuevos: sin esto, tras
        // agregar un código la lista de abajo cambia y el diálogo sigue
        // enseñando la de antes.
        setEditing((current) =>
          current
            ? (detail.variants.find((v) => v.uuid === current.uuid) ?? null)
            : null,
        );
      } catch (error: unknown) {
        if (active) setLoadError(errorText(error));
      } finally {
        if (active) setIsResolved(true);
      }
    })();

    return (): void => {
      active = false;
    };
  }, [store, uuid, reloadToken]);

  const saveVariant = async (values: {
    sku: string;
    name: string;
    basePrice: number;
    costPrice: number;
    unitUuid: string;
    priceReason: string;
  }): Promise<void> => {
    if (!store || !editing) return;
    setIsBusy(true);
    setPanelError(null);
    try {
      await updateVariant({
        storeUuid: store.uuid,
        uuid: editing.uuid,
        sku: values.sku,
        name: values.name,
        basePrice: values.basePrice,
        costPrice: values.costPrice,
        unitUuid: values.unitUuid,
        ...(values.priceReason && { priceReason: values.priceReason }),
      });
      setPanel(null);
      setEditing(null);
      reload();
    } catch (error: unknown) {
      setPanelError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const runBarcode = async (action: () => Promise<unknown>): Promise<void> => {
    setIsBusy(true);
    setPanelError(null);
    try {
      await action();
      reload();
    } catch (error: unknown) {
      setPanelError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const changeStatus = async (
    status: "ACTIVE" | "INACTIVE" | "ARCHIVED",
  ): Promise<void> => {
    if (!store || !product) return;
    if (
      status === "ARCHIVED" &&
      !confirm(
        `¿Archivar ${product.name}? Deja de aparecer en el punto de venta; sus ventas pasadas no se tocan.`,
      )
    ) {
      return;
    }
    setIsBusy(true);
    try {
      await updateProduct({ storeUuid: store.uuid, uuid, status });
      reload();
    } catch (error: unknown) {
      setLoadError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const changeCategory = async (categoryUuid: string): Promise<void> => {
    if (!store) return;
    setIsBusy(true);
    try {
      await updateProduct({ storeUuid: store.uuid, uuid, categoryUuid });
      reload();
    } catch (error: unknown) {
      setLoadError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-28 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-64 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando el producto…</span>
      </div>
    );
  }

  if (loadError && !product) return <ErrorNote message={loadError} />;
  if (!product || !store) {
    return <ErrorNote message="No se encontró el producto." />;
  }

  const byVariant = (variantUuid: string): VariantStock[] =>
    stock.filter((row) => row.variantUuid === variantUuid);
  const totalStock = stock.reduce((sum, row) => sum + row.quantity, 0);

  const columns: Column<Variant>[] = [
    {
      key: "variante",
      header: "Variante",
      render: (row) => (
        <div className="min-w-0">
          <TruncatedText className="font-medium text-texto">
            {row.name ?? product.name}
            {row.isDefault && product.hasVariants ? (
              <span className="ml-2 text-xs font-normal text-tenue">
                por defecto
              </span>
            ) : null}
          </TruncatedText>
          <p className="cifra truncate text-xs text-tenue">
            {row.sku}
            {row.unit ? ` · ${row.unit.name}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "precio",
      header: "Precio",
      align: "right",
      render: (row) => (
        <span className="cifra font-semibold whitespace-nowrap text-texto">
          <Money amount={row.basePrice} />
        </span>
      ),
    },
    {
      key: "costo",
      header: "Costo",
      align: "right",
      hideBelow: "sm",
      render: (row) =>
        row.costPrice > 0 ? (
          <span className="cifra whitespace-nowrap text-tenue">
            <Money amount={row.costPrice} />
          </span>
        ) : (
          <span className="text-tenue">—</span>
        ),
    },
    {
      key: "margen",
      header: "Margen",
      align: "right",
      hideBelow: "md",
      render: (row) => {
        const gain = margin(row.basePrice, row.costPrice);
        if (gain === null) {
          return <span className="text-xs text-tenue">Sin costo</span>;
        }
        return (
          <b
            className={`cifra font-semibold ${gain < 0 ? "text-error-texto" : "text-texto"}`}
          >
            {gain.toFixed(1)} %
          </b>
        );
      },
    },
    {
      key: "existencia",
      header: "Existencia",
      align: "right",
      render: (row) => {
        const rows = byVariant(row.uuid);
        const total = rows.reduce((sum, item) => sum + item.quantity, 0);
        return (
          <div className="flex flex-col items-end gap-0.5">
            <b className="cifra font-semibold text-texto">
              {formatQuantity(total)}
            </b>
            {/* Con más de una sucursal el total no basta: se dice dónde está. */}
            {rows.length > 1 ? (
              <span className="text-[11px] text-tenue">
                {rows
                  .filter((item) => item.quantity > 0)
                  .map((item) => `${item.branchName}: ${formatQuantity(item.quantity)}`)
                  .join(" · ") || "sin existencia"}
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "codigos",
      header: "Códigos",
      align: "right",
      render: (row) => (
        <Button
          size="md"
          variant="ghost"
          onClick={() => {
            setEditing(row);
            setPanelError(null);
            setPanel("barcodes");
          }}
        >
          <Barcode size={15} aria-hidden="true" />
          {row.barcodes.length > 0 ? row.barcodes.length : "Agregar"}
        </Button>
      ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) =>
        isOwner ? (
          <Button
            size="md"
            variant="ghost"
            onClick={() => {
              setEditing(row);
              setPanelError(null);
              setPanel("variant");
            }}
            aria-label={`Editar ${row.name ?? row.sku}`}
          >
            <Pencil size={15} aria-hidden="true" />
            Editar
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      {loadError ? <ErrorNote message={loadError} /> : null}

      <Card className="px-4 py-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold tracking-tight text-texto">
                {product.name}
              </h2>
              <StatusChip
                tone={PRODUCT_STATUS[product.status].tone}
                label={PRODUCT_STATUS[product.status].label}
              />
              {product.productType === "SERVICE" ? (
                <StatusChip tone="info" label="Servicio" />
              ) : null}
            </div>
            <p className="text-sm text-tenue">
              {product.category ? `${product.category.name} · ` : ""}
              {product.brand ? `${product.brand.name} · ` : ""}
              En existencia{" "}
              <b className="cifra font-semibold text-texto">
                {formatQuantity(totalStock)}
              </b>{" "}
              · alta {formatDate(product.createdAt)}
            </p>
            {product.description ? (
              <p className="max-w-prose text-[13.5px] text-tenue">
                {product.description}
              </p>
            ) : null}
          </div>

          {isOwner ? (
            <div className="flex flex-wrap gap-2">
              <select
                value={product.category?.uuid ?? ""}
                onChange={(e) => void changeCategory(e.target.value)}
                disabled={isBusy}
                aria-label="Categoría del producto"
                className="h-[38px] max-sm:h-11 pointer-coarse:h-11 rounded-campo border border-borde bg-superficie px-3 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden"
              >
                <option value="">Sin categoría</option>
                {categories.map((category) => (
                  <option key={category.uuid} value={category.uuid}>
                    {category.name}
                  </option>
                ))}
              </select>

              {product.status === "ACTIVE" ? (
                <Button
                  size="md"
                  variant="secondary"
                  onClick={() => void changeStatus("INACTIVE")}
                  disabled={isBusy}
                >
                  Pausar
                </Button>
              ) : (
                <Button
                  size="md"
                  variant="secondary"
                  onClick={() => void changeStatus("ACTIVE")}
                  disabled={isBusy}
                >
                  Poner a la venta
                </Button>
              )}

              {product.status !== "ARCHIVED" ? (
                <Button
                  size="md"
                  variant="ghost"
                  onClick={() => void changeStatus("ARCHIVED")}
                  disabled={isBusy}
                >
                  Archivar
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </Card>

      <Section
        title={product.hasVariants ? "Variantes" : "Precio y existencia"}
        description={
          product.hasVariants
            ? "Cada presentación con su precio, su margen y su existencia."
            : "El precio con el que se vende y lo que queda en el estante."
        }
        flush
      >
        <Table
          columns={columns}
          rows={product.variants}
          rowKey={(row) => row.uuid}
          caption="Variantes del producto con precio, costo, margen y existencia"
          minWidth="56rem"
        />
      </Section>

      {stock.length > 0 ? (
        <Section
          title="Existencia por sucursal"
          description="Dónde está la mercadería. Lo reservado ya está comprometido en un pedido."
          flush
        >
          <Table
            columns={[
              {
                key: "sucursal",
                header: "Sucursal",
                render: (row: VariantStock) => (
                  <span className="text-texto">{row.branchName}</span>
                ),
              },
              {
                key: "variante",
                header: "Variante",
                render: (row: VariantStock) => {
                  const variant = product.variants.find(
                    (v) => v.uuid === row.variantUuid,
                  );
                  return (
                    <span className="cifra text-tenue">
                      {variant?.name ?? variant?.sku ?? "—"}
                    </span>
                  );
                },
              },
              {
                key: "cantidad",
                header: "Cantidad",
                align: "right",
                render: (row: VariantStock) => (
                  <span className="inline-flex items-center justify-end gap-2">
                    <b className="cifra font-semibold text-texto">
                      {formatQuantity(row.quantity)}
                    </b>
                    {row.quantity <= 5 ? (
                      <StatusChip
                        tone={stockTone(row.quantity)}
                        label={row.quantity <= 0 ? "Agotado" : "Poco"}
                      />
                    ) : null}
                  </span>
                ),
              },
              {
                key: "reservado",
                header: "Reservado",
                align: "right",
                hideBelow: "sm",
                render: (row: VariantStock) => (
                  <span className="cifra text-tenue">
                    {formatQuantity(row.reservedQuantity)}
                  </span>
                ),
              },
            ]}
            rows={stock}
            rowKey={(row) => `${row.branchUuid}-${row.variantUuid}`}
            caption="Existencia de cada variante en cada sucursal"
            minWidth="36rem"
          />
        </Section>
      ) : null}

      {panel === "variant" && editing ? (
        <VariantDialog
          variant={editing}
          units={units}
          onClose={() => {
            setPanel(null);
            setEditing(null);
          }}
          onSave={(values) => void saveVariant(values)}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "barcodes" && editing ? (
        <BarcodeDialog
          variant={editing}
          onClose={() => {
            setPanel(null);
            setEditing(null);
          }}
          onAdd={(values) =>
            void runBarcode(() =>
              addBarcode({
                storeUuid: store.uuid,
                variantUuid: editing.uuid,
                barcode: values.barcode,
                ...(values.label && { label: values.label }),
              }),
            )
          }
          onRemove={(barcodeUuid) =>
            void runBarcode(() => removeBarcode(store.uuid, barcodeUuid))
          }
          onSetPrimary={(barcodeUuid) =>
            void runBarcode(() => setPrimaryBarcode(store.uuid, barcodeUuid))
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}
    </div>
  );
};

export default ProductDetailView;
