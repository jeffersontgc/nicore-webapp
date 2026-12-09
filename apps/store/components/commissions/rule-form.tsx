"use client";

import React from "react";
import {
  fetchCatalogProducts,
  fetchProduct,
  saveCommissionRule,
  type CatalogCategory,
  type CatalogProduct,
  type CommissionPlan,
  type CommissionRule,
  type CommissionRuleType,
  type ProductDetail,
} from "@nicore/data";
import { Check, Search } from "lucide-react";

import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import TextField from "@/components/ui/text-field";
import useDebounce from "@/hooks/useDebounce";
import { formatMoney, RULE_TYPE } from "@/lib/commission-labels";
import TruncatedText from "@/components/ui/truncated-text";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo guardar la regla.";

interface Props {
  storeUuid: string;
  plan: CommissionPlan;
  /** Si viene, se edita. Si no, se crea. */
  rule: CommissionRule | null;
  categories: CatalogCategory[];
  onClose: () => void;
  onSaved: (message: string | null) => void;
}

const NEEDS_PERCENT: CommissionRuleType[] = [
  "SALE_PERCENTAGE",
  "PRODUCT_PERCENTAGE",
  "CATEGORY_PERCENTAGE",
];

const NEEDS_FIXED: CommissionRuleType[] = [
  "FIXED_PER_SALE",
  "FIXED_PER_ITEM",
  "TARGET_BONUS",
];

const toNumber = (text: string): number | undefined => {
  const value = parseFloat(text.replace(",", "."));
  return Number.isFinite(value) ? value : undefined;
};

/**
 * Elegir el producto concreto de una regla de producto.
 *
 * Va sobre la variante y no sobre el producto porque es la variante la que tiene
 * precio: "Cemento" no cuesta nada, "Cemento saco 42.5 kg" sí. Una regla sobre
 * el producto pagaría lo mismo por el saco y por la bolsita.
 */
const VariantPicker = ({
  storeUuid,
  value,
  label,
  onPick,
}: {
  storeUuid: string;
  value: string;
  label: string | null;
  onPick: (uuid: string, name: string) => void;
}) => {
  const [search, setSearch] = React.useState<string>("");
  const debounced = useDebounce(search, 300);
  const [detail, setDetail] = React.useState<ProductDetail | null>(null);

  /**
   * Los resultados llevan la consulta con la que se pidieron.
   *
   * Con un array suelto habría que vaciarlo desde el efecto al borrar el texto, y
   * eso es un `setState` en el cuerpo de un efecto: una cascada de renders que
   * React 19 marca como error. Guardando la clave, «no hay resultados para lo
   * que hay escrito ahora» se deduce en el pintado.
   */
  const query = debounced.trim();
  const [results, setResults] = React.useState<{
    key: string;
    items: CatalogProduct[];
  } | null>(null);
  const matches = results?.key === query ? results.items : [];

  React.useEffect((): (() => void) => {
    let alive = true;
    if (query.length < 2) return () => undefined;

    void fetchCatalogProducts({
      storeUuid,
      search: query,
      page: 1,
      take: 8,
    })
      .then((page) => {
        if (alive) setResults({ key: query, items: page.data });
      })
      .catch(() => undefined);

    return (): void => {
      alive = false;
    };
  }, [storeUuid, query]);

  return (
    <div className="space-y-2">
      <div className="space-y-1.5">
        <label
          htmlFor="rule-product"
          className="block text-xs font-semibold text-texto"
        >
          En qué producto
        </label>
        {value ? (
          <p className="flex flex-wrap items-center gap-2 rounded-campo border border-violeta bg-violeta-suave px-3 py-2.5 text-sm">
            <Check size={15} aria-hidden="true" className="text-violeta-texto" />
            <b className="min-w-0 flex-1 font-semibold text-violeta-texto">
              <TruncatedText>{label ?? "Producto elegido"}</TruncatedText>
            </b>
            <button
              type="button"
              onClick={() => {
                onPick("", "");
                setDetail(null);
                setSearch("");
              }}
              className="text-xs font-semibold text-violeta-texto underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
            >
              Cambiar
            </button>
          </p>
        ) : (
          <div className="relative">
            <Search
              size={18}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tenue"
            />
            <input
              id="rule-product"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoComplete="off"
              placeholder="Buscar por nombre o código…"
              className="w-full pr-3 pl-11 h-[38px] rounded-campo border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
            />
          </div>
        )}
      </div>

      {!value && detail === null && matches.length > 0 ? (
        <ul className="divide-y divide-borde rounded-campo border border-borde">
          {matches.map((product) => (
            <li key={product.uuid}>
              <button
                type="button"
                onClick={() => {
                  void fetchProduct(product.uuid)
                    .then((loaded) => setDetail(loaded))
                    .catch(() => undefined);
                }}
                className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                <span className="min-w-0 flex-1 text-sm text-texto">
                  <TruncatedText isFocusable={false}>{product.name}</TruncatedText>
                </span>
                <span className="cifra shrink-0 text-xs text-tenue">
                  {product.variantCount === 1
                    ? `C$ ${formatMoney(product.minPrice)}`
                    : `${product.variantCount} presentaciones`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {!value && detail !== null ? (
        <div className="space-y-1.5 rounded-campo border border-borde p-3">
          <p className="text-xs font-semibold text-tenue">
            Qué presentación de {detail.name}
          </p>
          <ul className="space-y-1">
            {detail.variants.map((variant) => (
              <li key={variant.uuid}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(
                      variant.uuid,
                      `${detail.name}${
                        detail.variants.length > 1 && variant.name
                          ? ` · ${variant.name}`
                          : ""
                      }`,
                    );
                    setDetail(null);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-campo px-2.5 py-2 text-left transition-colors hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                >
                  <span className="min-w-0 flex-1 text-sm text-texto">
                    <TruncatedText isFocusable={false}>
                    {variant.name || detail.name}
                    {variant.sku ? (
                      <span className="cifra text-tenue"> · {variant.sku}</span>
                    ) : null}
                    </TruncatedText>
                  </span>
                  <span className="cifra shrink-0 text-xs text-tenue">
                    C$ {formatMoney(variant.basePrice)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Button size="md" variant="ghost" onClick={() => setDetail(null)}>
            Buscar otro
          </Button>
        </div>
      ) : null}
    </div>
  );
};

/**
 * Alta y edición de una regla.
 *
 * **El tipo de regla se elige primero y decide el resto del formulario.** Pedir
 * porcentaje, monto fijo, meta, producto y categoría todos a la vez —y dejar
 * cinco campos vacíos— es la forma más rápida de que alguien ponga el 5 % en la
 * casilla del monto fijo y pague cinco córdobas por venta.
 *
 * **Cada tipo dice si se suma o si compite** en la misma tarjeta, no en un
 * manual: es la única cosa de las comisiones que nadie adivina, y equivocarse
 * ahí es la diferencia entre pagar el 8 % y pagar el 13 %.
 */
const RuleForm = ({
  storeUuid,
  plan,
  rule,
  categories,
  onClose,
  onSaved,
}: Props) => {
  const [ruleType, setRuleType] = React.useState<CommissionRuleType>(
    rule?.ruleType ?? "SALE_PERCENTAGE",
  );
  const [percentage, setPercentage] = React.useState<string>(
    rule?.percentage === null || rule?.percentage === undefined
      ? ""
      : String(rule.percentage),
  );
  const [fixedAmount, setFixedAmount] = React.useState<string>(
    rule?.fixedAmount === null || rule?.fixedAmount === undefined
      ? ""
      : String(rule.fixedAmount),
  );
  const [minimumAmount, setMinimumAmount] = React.useState<string>(
    rule?.minimumAmount === null || rule?.minimumAmount === undefined
      ? ""
      : String(rule.minimumAmount),
  );
  const [targetAmount, setTargetAmount] = React.useState<string>(
    rule?.targetAmount === null || rule?.targetAmount === undefined
      ? ""
      : String(rule.targetAmount),
  );
  const [categoryUuid, setCategoryUuid] = React.useState<string>(
    rule?.categoryUuid ?? "",
  );
  const [variantUuid, setVariantUuid] = React.useState<string>(
    rule?.productVariantUuid ?? "",
  );
  const [variantName, setVariantName] = React.useState<string | null>(
    rule?.productName ?? null,
  );
  const [priority, setPriority] = React.useState<string>(
    String(rule?.priority ?? 0),
  );
  const [isActive, setIsActive] = React.useState<boolean>(rule?.isActive ?? true);

  const [error, setError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);

  const meta = RULE_TYPE[ruleType];
  const needsPercent = NEEDS_PERCENT.includes(ruleType);
  const needsFixed = NEEDS_FIXED.includes(ruleType);

  const percentValue = toNumber(percentage);
  const fixedValue = toNumber(fixedAmount);
  const targetValue = toNumber(targetAmount);

  /** Lo que falta para que la regla pague algo. Un mensaje, no una lista. */
  const missing: string | null = needsPercent
    ? percentValue === undefined || percentValue <= 0
      ? "Poné el porcentaje que se paga."
      : ruleType === "PRODUCT_PERCENTAGE" && !variantUuid
        ? "Elegí de qué producto."
        : ruleType === "CATEGORY_PERCENTAGE" && !categoryUuid
          ? "Elegí de qué categoría."
          : null
    : fixedValue === undefined || fixedValue <= 0
      ? "Poné el monto que se paga."
      : ruleType === "TARGET_BONUS" &&
          (targetValue === undefined || targetValue <= 0)
        ? "Poné la meta que hay que cobrar para ganar el bono."
        : null;

  const save = (): void => {
    setIsBusy(true);
    setError(null);
    void saveCommissionRule({
      storeUuid,
      planUuid: plan.uuid,
      ...(rule && { uuid: rule.uuid }),
      ruleType,
      ...(needsPercent && percentValue !== undefined && {
        percentage: percentValue,
      }),
      ...(needsFixed && fixedValue !== undefined && {
        fixedAmount: fixedValue,
      }),
      ...(toNumber(minimumAmount) !== undefined && {
        minimumAmount: toNumber(minimumAmount),
      }),
      ...(ruleType === "TARGET_BONUS" &&
        targetValue !== undefined && { targetAmount: targetValue }),
      ...(ruleType === "PRODUCT_PERCENTAGE" &&
        variantUuid && { productVariantUuid: variantUuid }),
      ...(ruleType === "CATEGORY_PERCENTAGE" &&
        categoryUuid && { categoryUuid }),
      priority: toNumber(priority) ?? 0,
      isActive,
    })
      .then((result) => onSaved(result.message))
      .catch((failure: unknown) => setError(errorText(failure)))
      .finally(() => setIsBusy(false));
  };

  return (
    <Modal
      title={rule ? "Editar la regla" : `Nueva regla en ${plan.name}`}
      size="md"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isBusy}>
            Cancelar
          </Button>
          <Button
            onClick={save}
            disabled={isBusy || missing !== null}
            loading={isBusy}
            loadingText="Guardando…"
          >
            Guardar
          </Button>
        </>
      }
    >
      {error ? <ErrorNote message={error} /> : null}

      <div className="space-y-3">
        {/* El tipo, primero: decide todo lo demás */}
        <div className="space-y-1.5">
          <label
            htmlFor="rule-type"
            className="block text-xs font-semibold text-texto"
          >
            Qué clase de regla
          </label>
          <select
            id="rule-type"
            value={ruleType}
            onChange={(e) => {
              setRuleType(e.target.value as CommissionRuleType);
              setError(null);
            }}
            className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
          >
            {Object.entries(RULE_TYPE).map(([key, item]) => (
              <option key={key} value={key}>
                {item.label}
              </option>
            ))}
          </select>
          <p className="text-xs text-tenue">{meta.hint}</p>
        </div>

        <p
          className={`rounded-campo px-3 py-2.5 text-xs ${
            meta.stacks
              ? "bg-info-suave text-texto"
              : "bg-superficie-2 text-tenue"
          }`}
        >
          {meta.stacks ? (
            <>
              <b className="font-semibold">Esta regla se suma</b> a las demás del
              plan. Si ya hay un porcentaje, se paga el porcentaje{" "}
              <b>más</b> esto.
            </>
          ) : (
            <>
              <b className="font-semibold">Esta regla compite</b> con los otros
              porcentajes: cada línea de la venta paga por{" "}
              <b>una sola</b> de ellas, la más específica. Con «5 % en todo» y «8
              % en ferretería», una llave paga 8 %, no 13 %.
            </>
          )}
        </p>

        {/* Lo que pide este tipo y nada más */}
        {needsPercent ? (
          <TextField
            label="Cuánto por ciento"
            value={percentage}
            onChange={(e) => setPercentage(e.target.value)}
            inputMode="decimal"
            placeholder="5"
            helper="Sobre el importe de la línea sin impuesto y con el descuento ya restado."
            className="cifra text-right"
          />
        ) : (
          <TextField
            label={ruleType === "TARGET_BONUS" ? "Cuánto de bono" : "Cuánto fijo"}
            value={fixedAmount}
            onChange={(e) => setFixedAmount(e.target.value)}
            inputMode="decimal"
            placeholder="50"
            helper={
              ruleType === "FIXED_PER_ITEM"
                ? "Por cada unidad vendida."
                : ruleType === "TARGET_BONUS"
                  ? "Se paga una vez al mes si llega a la meta."
                  : "Por cada venta. En una venta a medias, se reparte."
            }
            className="cifra text-right"
          />
        )}

        {ruleType === "TARGET_BONUS" ? (
          <TextField
            label="Meta del mes"
            value={targetAmount}
            onChange={(e) => setTargetAmount(e.target.value)}
            inputMode="decimal"
            placeholder="50000"
            helper="Cuánto tiene que haber cobrado en el mes. Cobrado, no vendido."
            className="cifra text-right"
          />
        ) : null}

        {ruleType === "PRODUCT_PERCENTAGE" ? (
          <VariantPicker
            storeUuid={storeUuid}
            value={variantUuid}
            label={variantName}
            onPick={(uuid, label) => {
              setVariantUuid(uuid);
              setVariantName(label || null);
            }}
          />
        ) : null}

        {ruleType === "CATEGORY_PERCENTAGE" ? (
          <div className="space-y-1.5">
            <label
              htmlFor="rule-category"
              className="block text-xs font-semibold text-texto"
            >
              En qué categoría
            </label>
            <select
              id="rule-category"
              value={categoryUuid}
              onChange={(e) => setCategoryUuid(e.target.value)}
              className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
            >
              <option value="">Elegí una categoría</option>
              {categories.map((category) => (
                <option key={category.uuid} value={category.uuid}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {ruleType !== "FIXED_PER_ITEM" && ruleType !== "TARGET_BONUS" ? (
          <TextField
            label="Solo si la venta pasa de"
            value={minimumAmount}
            onChange={(e) => setMinimumAmount(e.target.value)}
            inputMode="decimal"
            placeholder="0"
            helper="Opcional. Dejalo vacío o en cero para que aplique siempre."
            className="cifra text-right"
          />
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Prioridad"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            inputMode="numeric"
            placeholder="0"
            helper="Entre dos reglas que compiten, gana la de más prioridad."
            className="cifra text-right"
          />

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-texto">
              Si está aplicando
            </span>
            <button
              type="button"
              aria-pressed={isActive}
              onClick={() => setIsActive((value) => !value)}
              className={`w-full rounded-campo border font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta h-[38px] px-3 text-[13px] max-sm:min-h-11 pointer-coarse:min-h-11 ${
                isActive
                  ? "border-violeta bg-violeta-suave text-violeta-texto"
                  : "border-borde bg-superficie text-tenue hover:border-borde-3"
              }`}
            >
              {isActive ? "Está activa" : "Está inactiva"}
            </button>
          </div>
        </div>

        {missing ? (
          <p
            role="status"
            className="rounded-campo bg-aviso-suave px-3 py-2.5 text-sm font-medium text-texto"
          >
            {missing}
          </p>
        ) : null}
      </div>
    </Modal>
  );
};

export default RuleForm;
