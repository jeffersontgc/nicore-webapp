"use client";

import React from "react";
import Link from "next/link";
import { Switch } from "@nicore/ui";
import { ChevronLeft, Info } from "lucide-react";

import { useShell } from "@/components/layout/shell-provider";
import FiscalProfileKnownData from "@/components/settings/fiscal-profile-known-data";
import FiscalProfileNotices from "@/components/settings/fiscal-profile-notices";
import {
  getTodayIsoDate,
} from "@/components/settings/fiscal-profile-view.helpers";
import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Section from "@/components/ui/section";
import Select, { type SelectOption } from "@/components/ui/select";
import TextField from "@/components/ui/text-field";
import {
  CASH_FIXED_LOCK_REASON,
  CASH_FIXED_REGIME,
  CASH_FIXED_UNAVAILABLE_LABEL,
  FISCAL_REGIME_LABEL,
  PERSON_TYPE_OPTIONS,
  TAXPAYER_SIZE_PLACEHOLDER,
  UNDECLARED_PLACEHOLDER,
  TAX_ENABLED_BLOCKS_CASH_FIXED,
  TAXPAYER_SIZE_OPTIONS,
} from "@/lib/fiscal-labels";
import { useFiscalProfileForm } from "@/lib/useFiscalProfileForm";
import { useStoreFiscalProfile } from "@/lib/useStoreFiscalProfile";

/**
 * El perfil fiscal: cómo está la tienda ante la DGI.
 *
 * RUC y razón social se siguen editando en «Datos de la tienda»; acá se ven. El
 * IVA lo ajusta Nicore, y por eso la cuota fija no se puede elegir mientras la
 * tienda lo cobre.
 */
const FiscalProfileView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const storeUuid = store?.uuid ?? "";

  const { profile, loadError, reload } = useStoreFiscalProfile(storeUuid);
  const {
    form,
    updateForm,
    resetEdits,
    handleRegimeChange,
    handleRequiredSelectChange,
    handleSave,
    isSaving,
    toast,
    saveError,
  } = useFiscalProfileForm(profile, storeUuid, reload);

  if (isShellLoading) {
    return (
      <p className="px-1 py-10 text-center text-sm text-tenue">Cargando…</p>
    );
  }

  if (!store) {
    return (
      <ErrorNote message="No hay una tienda elegida. Volvé a entrar y elegí una." />
    );
  }

  const isCashFixed = form?.fiscalRegime === CASH_FIXED_REGIME;
  const regimeOptions: SelectOption[] = [
    { value: "GENERAL", label: FISCAL_REGIME_LABEL.GENERAL },
    {
      value: CASH_FIXED_REGIME,
      label: profile?.taxEnabled
        ? CASH_FIXED_UNAVAILABLE_LABEL
        : FISCAL_REGIME_LABEL.CUOTA_FIJA,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/settings"
          className="inline-flex items-center gap-1 text-sm font-medium text-tenue transition-colors hover:text-texto"
        >
          <ChevronLeft size={15} aria-hidden="true" />
          Configuración
        </Link>
        <header className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Perfil fiscal
          </h1>
          <p className="text-[15px] text-tenue">
            Cómo declarás ante la DGI: régimen, categoría, retenciones y
            municipio.
          </p>
        </header>
      </div>

      {loadError ? <ErrorNote message={loadError} onRetry={reload} /> : null}
      {toast ? (
        <p
          role="status"
          className="rounded-campo border border-exito/40 bg-exito/10 px-3.5 py-2.5 text-sm text-texto"
        >
          {toast}
        </p>
      ) : null}

      {profile && form ? (
        <>
          <FiscalProfileNotices
            isRegimeUndeclared={profile.fiscalRegime === null}
            isTaxIdValid={profile.isTaxIdValid}
          />

          <FiscalProfileKnownData profile={profile} />

          <Section
            title="Tu situación ante la DGI"
            description="Lo que declarás vos. Se guarda solo lo que cambies."
          >
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Select
                    label="Régimen"
                    placeholder={UNDECLARED_PLACEHOLDER}
                    value={form.fiscalRegime}
                    onChange={handleRegimeChange}
                    options={regimeOptions}
                  />
                  {profile.taxEnabled ? (
                    <p className="text-sm text-tenue">
                      {TAX_ENABLED_BLOCKS_CASH_FIXED}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Select
                    label="Tipo de persona"
                    placeholder={UNDECLARED_PLACEHOLDER}
                    value={form.personType}
                    onChange={handleRequiredSelectChange("personType")}
                    options={PERSON_TYPE_OPTIONS}
                    disabled={isCashFixed}
                  />
                  {profile.personType === null && form.personType ? (
                    <p className="text-sm text-tenue">
                      Sugerido por la forma de tu RUC. Guardá para confirmarlo.
                    </p>
                  ) : null}
                </div>

                <Select
                  label="Categoría de contribuyente"
                  placeholder={TAXPAYER_SIZE_PLACEHOLDER}
                  value={form.taxpayerSize}
                  onChange={handleRequiredSelectChange("taxpayerSize")}
                  options={TAXPAYER_SIZE_OPTIONS}
                  disabled={isCashFixed}
                />

                <TextField
                  label="Municipio"
                  value={form.municipality}
                  maxLength={100}
                  onChange={(e) =>
                    updateForm({ municipality: e.target.value })
                  }
                />

                <TextField
                  label="Inicio de operaciones"
                  type="date"
                  max={getTodayIsoDate()}
                  value={form.operationsStartedOn}
                  onChange={(e) =>
                    updateForm({ operationsStartedOn: e.target.value })
                  }
                  helper="Los primeros tres años no pagan pago mínimo."
                />
              </div>

              <Switch
                label="Agente retenedor"
                helper="Encendelo si la DGI te designó para retener impuestos al pagar."
                checked={form.isWithholdingAgent}
                disabled={isCashFixed}
                onChange={(e) =>
                  updateForm({ isWithholdingAgent: e.target.checked })
                }
              />

              {isCashFixed ? (
                <p className="flex gap-2.5 rounded-campo bg-superficie-2 px-3.5 py-3 text-sm text-tenue">
                  <Info
                    size={16}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0"
                  />
                  {CASH_FIXED_LOCK_REASON}
                </p>
              ) : null}
            </div>

            {saveError ? (
              <div className="mt-4">
                <ErrorNote message={saveError} />
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t border-borde pt-4">
              <Button
                variant="ghost"
                onClick={resetEdits}
                disabled={isSaving}
              >
                Deshacer
              </Button>
              <Button
                onClick={() => void handleSave()}
                loading={isSaving}
                loadingText="Guardando…"
              >
                Guardar el perfil
              </Button>
            </div>
          </Section>
        </>
      ) : loadError ? null : (
        <p className="px-1 py-10 text-center text-sm text-tenue">Cargando…</p>
      )}
    </div>
  );
};

export default FiscalProfileView;
